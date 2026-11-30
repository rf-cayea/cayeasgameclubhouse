import { it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { TestD1 } from "./helpers/d1";
import { PokerRooms } from "../server/poker-rooms";
const actor = {
  principal: "member:11111111-1111-4111-8111-111111111111",
  jokers: false,
};
it("credits daily Poker Gold once across concurrent claims and resets at Eastern midnight", async () => {
  const db = new TestD1();
  let now = Date.parse("2026-11-23T04:59:00Z");
  const poker = new PokerRooms(db, () => now);
  try {
    const first = (await poker.read(actor)).account;
    expect(first.gold).toBe(100000);
    expect(first.dailyGold).toMatchObject({
      dayKey: "2026-11-22",
      claimed: false,
      amount: 1000,
    });
    const command = {
      operation: "claim_daily_gold",
      dayKey: first.dailyGold!.dayKey,
      requestId: randomUUID(),
    };
    await Promise.all([
      poker.command(actor, command),
      poker.command(actor, { ...command, requestId: randomUUID() }),
    ]);
    expect((await poker.read(actor)).account).toMatchObject({
      gold: 101000,
      dailyGold: { claimed: true },
    });
    expect((await poker.command(actor, command)).account.gold).toBe(101000);
    now = Date.parse("2026-11-23T05:00:00Z");
    const next = (await poker.read(actor)).account;
    expect(next.dailyGold).toMatchObject({
      dayKey: "2026-11-23",
      claimed: false,
    });
    await expect(
      poker.command(actor, { ...command, requestId: randomUUID() }),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (
        await poker.command(actor, {
          operation: "claim_daily_gold",
          dayKey: next.dailyGold!.dayKey,
          requestId: randomUUID(),
        })
      ).account.gold,
    ).toBe(102000);
    await expect(
      poker.command(
        { principal: "guest:test", jokers: false },
        {
          operation: "claim_daily_gold",
          dayKey: next.dailyGold!.dayKey,
          requestId: randomUUID(),
        },
      ),
    ).rejects.toMatchObject({ status: 401 });
  } finally {
    db.sqlite.close();
  }
});
it("lets a broke member claim enough Gold to re-enter the minimum buy-in", async () => {
  const db = new TestD1(),
    poker = new PokerRooms(db);
  try {
    await poker.read(actor);
    db.sqlite
      .prepare(
        "UPDATE poker_accounts SET data=json_set(data,'$.gold',0) WHERE principal=?",
      )
      .run(actor.principal);
    const view = (await poker.read(actor)).account;
    const r = await poker.command(actor, {
      operation: "claim_daily_gold",
      dayKey: view.dailyGold!.dayKey,
      requestId: randomUUID(),
    });
    expect(r.account.gold).toBe(1000);
  } finally {
    db.sqlite.close();
  }
});
