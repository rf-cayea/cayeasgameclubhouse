import { it, expect } from "vitest";
import {
  newMancala,
  moveMancala,
  legalPits,
  mancalaComputer,
  MANCALA_VARIANTS,
  type MancalaVariant,
} from "../src/lib/mancala";
import {
  MANCALA_PIECES,
  MANCALA_BOARDS,
  MANCALA_COLLECTIBLES,
} from "../src/lib/mancala-designs";
import { mancalaRoom } from "../server/mancala-rooms";
import { tableMatches } from "../server/table-matchmaking";
import { TestD1 } from "./helpers/d1";
import { ECONOMY_CATALOG } from "../src/lib/economy-protocol";
import { EconomyStore } from "../server/economy";
it("gives extra turns, captures the opposite pit, and skips the other store", () => {
  const opening = moveMancala(newMancala(), 2)!;
  expect(opening.extra).toBe(true);
  expect(opening.state.turn).toBe(0);
  expect(opening.state.pits[6]).toBe(1);
  const capture = {
    ...newMancala(),
    pits: [1, 0, 1, 1, 1, 1, 20, 1, 1, 1, 1, 4, 1, 15],
  };
  const result = moveMancala(capture, 0)!;
  expect(result.captured).toBe(5);
  expect(result.state.pits[1]).toBe(0);
  expect(result.state.pits[11]).toBe(0);
  expect(result.state.turn).toBe(1);
  const lap = {
    ...newMancala(),
    pits: [13, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0],
  };
  const cycled = moveMancala(lap, 0)!;
  expect(cycled.state.pits[13]).toBe(0);
  expect(cycled.frames.every((f) => f.pits[13] === 0)).toBe(true);
});
it("sweeps both rows when either empties and supports a tied result", () => {
  const s = {
    ...newMancala(),
    pits: [0, 0, 0, 0, 0, 1, 23, 1, 1, 1, 1, 1, 1, 18],
  };
  const result = moveMancala(s, 5)!;
  expect(result.state.winner).toBe("draw");
  expect(result.state.pits[6]).toBe(24);
  expect(result.state.pits[13]).toBe(24);
  expect(legalPits(result.state)).toEqual([]);
});
it("Avalanche relays from nonempty landing pits and performs no empty-pit capture", () => {
  const start = newMancala("avalanche"),
    result = moveMancala(start, 0)!;
  expect(result.frames.length).toBeGreaterThan(5);
  expect(result.captured).toBe(0);
  expect(result.state.pits.reduce((a, b) => a + b, 0)).toBe(48);
});
it.each(Object.keys(MANCALA_VARIANTS) as MancalaVariant[])(
  "%s completes a legal computer game while conserving all pieces",
  (variant) => {
    let state = newMancala(variant),
      moves = 0;
    while (state.winner === null && moves++ < 300) {
      const result = moveMancala(
        state,
        mancalaComputer(state, moves % 2 === 0),
      )!;
      expect(
        result.state.pits.every((n) => Number.isInteger(n) && n >= 0),
      ).toBe(true);
      expect(result.state.pits.reduce((a, b) => a + b, 0)).toBe(
        variant === "deep" ? 72 : 48,
      );
      for (const frame of result.frames)
        expect(frame.pits.reduce((a, b) => a + b, 0) + frame.hand).toBe(
          variant === "deep" ? 72 : 48,
        );
      state = result.state;
    }
    expect(state.winner).not.toBeNull();
  },
);
it.each(Object.keys(MANCALA_VARIANTS) as MancalaVariant[])(
  "%s public table supports private links, synchronized moves, retries and leaving",
  async (variant) => {
    const db = new TestD1(),
      host = (await tableMatches(db, "a", "mancala", {
        op: "create",
        variant,
      })) as { code: string };
    expect(
      ((await tableMatches(db, "b", "mancala", null)) as { rooms: unknown[] })
        .rooms,
    ).toHaveLength(1);
    const joined = await mancalaRoom(db, "b", { op: "join", code: host.code });
    expect(joined.seat).toBe(1);
    expect(
      ((await tableMatches(db, "c", "mancala", null)) as { rooms: unknown[] })
        .rooms,
    ).toHaveLength(0);
    await expect(
      mancalaRoom(db, "c", { op: "join", code: host.code }),
    ).rejects.toThrow();
    const command = {
      op: "move",
      code: host.code,
      revision: joined.revision,
      pit: 0,
      requestId: crypto.randomUUID(),
    };
    await expect(mancalaRoom(db, "b", command)).rejects.toThrow();
    const moved = await mancalaRoom(db, "a", command),
      retry = await mancalaRoom(db, "a", command);
    expect(retry.state).toEqual(moved.state);
    expect(retry.revision).toBe(moved.revision);
    expect((await mancalaRoom(db, "b", { code: host.code })).state).toEqual(
      moved.state,
    );
    await mancalaRoom(db, "a", { op: "leave", code: host.code });
    expect((await mancalaRoom(db, "b", { code: host.code })).state.winner).toBe(
      1,
    );
    db.sqlite.close();
  },
);
it("provides 30 piece sets and 15 boards, persists purchases and rejects unowned equipment", async () => {
  const db = new TestD1(),
    actor = { principal: "member:11111111-1111-4111-8111-111111111111" },
    store = new EconomyStore(db);
  await store.ensureMember(actor, {
    wallet: { points: 50000, owned: [], equipped: {} },
    awards: [],
  });
  expect(MANCALA_PIECES).toHaveLength(30);
  expect(new Set(MANCALA_PIECES.map((d) => d.id)).size).toBe(30);
  expect(MANCALA_PIECES.filter((d) => d.kind === "gem")).toHaveLength(15);
  await expect(
    store.command(actor, {
      operation: "equip",
      slot: "mancala_pieces",
      itemId: MANCALA_PIECES[0].id,
    }),
  ).rejects.toThrow();
  const catalog = ECONOMY_CATALOG;
  for (const design of MANCALA_COLLECTIBLES) {
    const item = catalog.find((i) => i.id === design.id)!;
    await store.command(actor, {
      operation: "purchase",
      itemId: design.id,
      payment: "cash",
    });
    const result = await store.command(actor, {
      operation: "equip",
      slot: design.slot,
      itemId: design.id,
    });
    expect(result.wallet.equipped[design.slot]).toBe(design.id);
  }
  expect(
    (await store.wallet(actor)).owned.filter((i) => i.startsWith("mancala-")),
  ).toHaveLength(45);
  expect(MANCALA_BOARDS).toHaveLength(15);
  db.sqlite.close();
});

it.each([true, false])(
  "earns Mancala crates from completed wins, unlocks boards and never pays twice (computer %s)",
  async (computer) => {
    const db = new TestD1(),
      id = "11111111-1111-4111-8111-111111111111",
      other = "22222222-2222-4222-8222-222222222222";
    const actor = { principal: "member:" + id },
      opponent = "member:" + other;
    const store = new EconomyStore(db, Date.now, (n) => (n === 45 ? 30 : 0));
    await store.ensureMember(actor);
    await store.ensureMember({ principal: opponent });
    const required = computer ? 7 : 5;
    try {
      for (let crate = 0; crate < 3; crate++) {
        for (let n = 0; n < required; n++) {
          let room = await mancalaRoom(db, actor.principal, {
            op: "create",
            variant: "classic",
            computer,
          });
          if (!computer)
            await mancalaRoom(db, opponent, { op: "join", code: room.code });
          const raw = JSON.parse(
            (
              db.sqlite
                .prepare("SELECT data FROM mancala_rooms WHERE code=?")
                .get(room.code) as { data: string }
            ).data,
          );
          raw.state.pits = [0, 0, 0, 0, 0, 1, 24, 1, 1, 1, 1, 1, 1, 17];
          db.sqlite
            .prepare("UPDATE mancala_rooms SET data=? WHERE code=?")
            .run(JSON.stringify(raw), room.code);
          room = await mancalaRoom(db, actor.principal, {
            op: "move",
            code: room.code,
            revision: raw.revision,
            pit: 5,
            requestId: crypto.randomUUID(),
          });
          expect(room.state.winner).toBe(0);
          if(crate===0 && n===0){
            const view=(await store.read(actor)).dailyPlay!;
            expect(view.games.find(game=>game.game==='mancala')).toMatchObject({completed:1,claimed:false,cash:5});
            const claim={operation:'claim_daily_game',dayKey:view.dayKey,game:'mancala'};
            const paid=await store.command(actor,claim);
            expect(paid.receipt.cash).toBe(5);
            const retry=await store.command(actor,claim);
            expect(retry.receipt.alreadyApplied).toBe(true);
            expect(retry.wallet.points).toBe(paid.wallet.points);
            if(!computer)expect((await store.read({principal:opponent})).dailyPlay!.games.find(game=>game.game==='mancala')!.completed).toBe(1);
          }

          await mancalaRoom(db, actor.principal, {
            op: "get",
            code: room.code,
          });
        }
        const before = await store.read(actor),
          earned = before.rewardCrates!.mancala;
        expect(earned.unopened).toBe(1);
        expect(earned.totalEarned).toBe(crate + 1);
        expect(
          (await store.read({ principal: opponent })).rewardCrates!.mancala
            .totalEarned,
        ).toBe(0);
        const crateId = earned.available[0].id;
        const opened = await store.command(actor, {
          operation: "open_reward_crate",
          collection: "mancala",
          crateId,
        });
        expect(opened.receipt.crate).toMatchObject({
          itemId: MANCALA_BOARDS[0].id,
          fragments: crate + 1,
          unlocked: crate === 2,
          cash: computer ? 15 : 50,
        });
        const retry = await store.command(actor, {
          operation: "open_reward_crate",
          collection: "mancala",
          crateId,
        });
        expect(retry.receipt.alreadyApplied).toBe(true);
        expect(retry.wallet.points).toBe(opened.wallet.points);
      }
      const equipped = await store.command(actor, {
        operation: "equip",
        slot: "mancala_board",
        itemId: MANCALA_BOARDS[0].id,
      });
      expect(equipped.wallet.equipped.mancala_board).toBe(MANCALA_BOARDS[0].id);
    } finally {
      db.sqlite.close();
    }
  },
);
it("does not advance crates for abandoned or guest-opponent Mancala tables", async () => {
  const db = new TestD1(),
    actor = { principal: "member:11111111-1111-4111-8111-111111111111" },
    store = new EconomyStore(db);
  await store.ensureMember(actor);
  const left = await mancalaRoom(db, actor.principal, {
    op: "create",
    variant: "classic",
    computer: true,
  });
  await mancalaRoom(db, actor.principal, { op: "leave", code: left.code });
  const guest = await mancalaRoom(db, actor.principal, {
    op: "create",
    variant: "classic",
  });
  await mancalaRoom(db, "guest:test", { op: "join", code: guest.code });
  const raw = JSON.parse(
    (
      db.sqlite
        .prepare("SELECT data FROM mancala_rooms WHERE code=?")
        .get(guest.code) as { data: string }
    ).data,
  );
  raw.state.pits = [0, 0, 0, 0, 0, 1, 24, 1, 1, 1, 1, 1, 1, 17];
  db.sqlite
    .prepare("UPDATE mancala_rooms SET data=? WHERE code=?")
    .run(JSON.stringify(raw), guest.code);
  await mancalaRoom(db, actor.principal, {
    op: "move",
    code: guest.code,
    revision: raw.revision,
    pit: 5,
    requestId: crypto.randomUUID(),
  });
  const crates = (await store.read(actor)).rewardCrates!.mancala;
  expect(crates.totalEarned).toBe(0);
  expect(crates.progress).toEqual({ humanWins: 0, computerWins: 0 });
  db.sqlite.close();
});
