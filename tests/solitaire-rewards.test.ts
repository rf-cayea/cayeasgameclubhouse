import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { TestD1 } from "./helpers/d1";
import { solitaireCommand } from "../server/solitaire";
import { EconomyStore } from "../server/economy";
import {
  newSolitaire,
  allSolitaireCards,
  type SolitaireMode,
} from "../src/lib/solitaire";
import { SHARED_DECKS } from "../src/lib/playing-decks";
import { ACHIEVEMENTS } from "../src/lib/achievement-catalog";
const id = "11111111-1111-4111-8111-111111111111",
  principal = "member:" + id;
it("verifies completed deals, earns a shared-deck crate every five wins and unlocks matching fragments", async () => {
  const db = new TestD1(),
    store = new EconomyStore(db, Date.now, () => 0);
  await store.ensureMember({ principal });
  try {
    for (let n = 0; n < 15; n++) {
      const mode = (
        ["klondike", "freecell", "pyramid", "tripeaks"] as SolitaireMode[]
      )[n % 4];
      const run = (await solitaireCommand(db, principal, {
        op: "start",
        mode,
        draw: 1,
      })) as { id: string; initial: ReturnType<typeof newSolitaire> };
      expect(allSolitaireCards(run.initial)).toHaveLength(52);
      await expect(
        solitaireCommand(db, principal, {
          op: "complete",
          id: run.id,
          actions: [{ type: "draw" }],
        }),
      ).rejects.toThrow();
      const initial = newSolitaire(mode);
      let action;
      if (mode === "klondike" || mode === "freecell") {
        initial.stock = [];
        initial.waste = [];
        initial.tableau = initial.tableau.map(() => []);
        initial.tableau[0] = ["KS"];
        initial.hidden = initial.hidden.map(() => 0);
        initial.foundations = [..."SHDC"].map((suit) =>
          [..."A23456789TJQK"].map((rank) => rank + suit),
        );
        initial.foundations[0].pop();
        action = {
          type: "move",
          from: { zone: "tableau", index: 0 },
          to: { zone: "foundation", index: 0 },
        };
      } else {
        initial.layout = Array(28).fill(null);
        initial.layout[0] = "KS";
        initial.waste = mode === "tripeaks" ? ["AS"] : [];
        action = { type: "remove", indices: [0] };
      }
      db.sqlite
        .prepare("UPDATE solitaire_runs SET initial=? WHERE id=?")
        .run(JSON.stringify(initial), run.id);
      await expect(
        solitaireCommand(db, "member:other", {
          op: "complete",
          id: run.id,
          actions: [action],
        }),
      ).rejects.toMatchObject({ status: 403 });
      await Promise.all([
        solitaireCommand(db, principal, {
          op: "complete",
          id: run.id,
          actions: [action],
        }),
        solitaireCommand(db, principal, {
          op: "complete",
          id: run.id,
          actions: [action],
        }),
      ]);
      const view = await store.read({ principal });
      expect(view.stats.solitaireWins).toBe(n + 1);
      expect(view.rewardCrates!.solitaire.totalEarned).toBe(
        Math.floor((n + 1) / 5),
      );
      expect(view.rewardCrates!.solitaire.progress!.computerWins).toBe(
        (n + 1) % 5,
      );
      if ((n + 1) % 5 === 0) {
        const crate = view.rewardCrates!.solitaire.available[0].id;
        const opened = await store.command(
          { principal },
          {
            operation: "open_reward_crate",
            collection: "solitaire",
            crateId: crate,
          },
        );
        expect(opened.receipt.crate).toMatchObject({
          itemId: SHARED_DECKS[0].id,
          fragments: (n + 1) / 5,
          unlocked: n === 14,
          cash: 15,
        });
      }
    }
    const view = await store.read({ principal });
    expect(view.wallet.owned).toContain(SHARED_DECKS[0].id);
    expect(view.stats.solitaireModes).toBe(4);
    expect(
      view.dailyPlay!.games.find((g) => g.game === "solitaire")!.completed,
    ).toBe(15);
    const badge = view.achievements.find(
      (a) => a.id === "solitaire-milestone-1",
    )!;
    expect(badge.unlocked).toBe(true);
    const before = view.wallet.points;
    const claimed = await store.command(
      { principal },
      { operation: "claim_achievement", achievementId: badge.id },
    );
    expect(claimed.wallet.points).toBe(before + badge.reward);
    const retry = await store.command(
      { principal },
      { operation: "claim_achievement", achievementId: badge.id },
    );
    expect(retry.receipt.alreadyApplied).toBe(true);
    expect(retry.wallet.points).toBe(claimed.wallet.points);
  } finally {
    db.sqlite.close();
  }
});
it("adds milestones for every new game, includes recorded completions and increases unclaimed rewards by 50%", async () => {
  const db = new TestD1(),
    store = new EconomyStore(db);
  await store.ensureMember({ principal });
  try {
    for (const game of ["cribbage", "mahjong", "billiards", "mancala"])
      db.sqlite
        .prepare("INSERT INTO daily_match_events VALUES(?,?,?,?,?)")
        .run(id, game, randomUUID(), "2026-11-22", Date.now());
    const view = await store.read({ principal });
    for (const game of ["cribbage", "mahjong", "billiards", "mancala"])
      expect(
        view.achievements.find((a) => a.id === game + "-milestone-1"),
      ).toMatchObject({ unlocked: true, progress: 1, reward: 15 });
    expect(ACHIEVEMENTS.find((a) => a.id === "faith-clear-1")).toMatchObject({
      reward: 15,
      cashReward: 3,
    });
    expect(ACHIEVEMENTS.find((a) => a.id === "member-points-100")!.reward).toBe(
      8,
    );
    const sources = view.stats;
    expect(sources).toMatchObject({
      cribbageMatches: 1,
      mahjongClears: 1,
      billiardsMatches: 1,
      mancalaMatches: 1,
      newGameMatches: 4,
      totalFinishes: 4,
    });
  } finally {
    db.sqlite.close();
  }
});
