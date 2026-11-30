import { describe, it, expect } from "vitest";
import {
  rack,
  tick,
  guide,
  play,
  computerShot,
  settle,
  clearSpot,
  type Ball,
  type Mode,
  type Events,
} from "../src/lib/billiards";
import { poolRoom } from "../server/billiards-rooms";
import { TestD1 } from "./helpers/d1";
const ball = (n: number, x: number, y: number, vx = 0, vy = 0): Ball => ({
  n,
  x,
  y,
  vx,
  vy,
});
const events = (): Events => ({ first: null, rail: false, pots: [] });
const shot = { angle: 0, power: 0.85, pocket: 2, called: 1 };
describe("pool table", () => {
  it("transfers speed on a straight hit and splits a cut along the contact normal", () => {
    for (const y of [100, 108]) {
      const balls = [ball(0, 100, 100, 400), ball(1, 120, y)],
        ev = events();
      for (let i = 0; i < 10 && !ev.first; i++) tick(balls, ev);
      expect(ev.first).toBe(1);
      if (y === 100) {
        expect(balls[1].vx).toBeGreaterThan(380);
        expect(balls[0].vx).toBeLessThan(10);
      } else {
        expect(balls[1].vy).toBeGreaterThan(0);
        expect(balls[0].vy).toBeLessThan(0);
      }
    }
  });
  it("preserves the tangential component on a bank and predicts the object direction", () => {
    const b = ball(1, 140, 9, 100, -400),
      ev = { ...events(), first: 1 };
    tick([b], ev);
    expect(b.vy).toBeGreaterThan(327);
    expect(b.vy).toBeLessThan(328);
    expect(b.vx).toBeCloseTo(100, 0);
    expect(ev.rail).toBe(true);
    const s = { ...rack(9), balls: [ball(0, 150, 140), ball(1, 300, 145)] };
    const g = guide(s, 0);
    expect(g.object[1].y).toBeGreaterThan(g.object[0].y);
    expect(g.deflect[1].y).toBeLessThan(g.deflect[0].y);
  });
  it("captures all six pocket entries and banks off intact cushions", () => {
    for (const [index, [x, y, dx, dy]] of [
      [12, 12, -1, -1],
      [360, 15, 0, -1],
      [708, 12, 1, -1],
      [12, 348, -1, 1],
      [360, 345, 0, 1],
      [708, 348, 1, 1],
    ].entries()) {
      const balls = [ball(2, x, y, 500 * dx, 500 * dy)],
        ev = events();
      for (let i = 0; i < 12 && balls.length; i++) tick(balls, ev);
      expect(ev.pots).toEqual([{ n: 2, p: index }]);
    }
  });
  it.each([8, 9, 10] as Mode[])(
    "settles the %i-ball break deterministically with no lost or overlapping balls",
    (mode) => {
      const s = rack(mode),
        cmd = computerShot(s),
        a = play(s, cmd),
        b = play(s, cmd, true);
      expect(b.state).toEqual(a.state);
      expect(a.events.first).toBe(1);
      expect(b.frames.length).toBeGreaterThan(10);
      const balls = a.state.balls;
      expect(balls.length).toBe(
        s.balls.length -
          a.events.pots.filter(
            (p) => p.n && !(p.n === mode && !a.state.winner && mode !== 9),
          ).length,
      );
      for (const v of balls) {
        expect(v.vx).toBe(0);
        expect(v.vy).toBe(0);
        expect(Number.isFinite(v.x + v.y)).toBe(true);
      }
      for (let i = 0; i < balls.length; i++)
        for (const o of balls.slice(i + 1))
          expect(
            Math.hypot(o.x - balls[i].x, o.y - balls[i].y),
          ).toBeGreaterThan(15.98);
    },
  );
  it("assigns groups after the break, enforces the called 8, and respots an early 10", () => {
    const s = { ...rack(8), shots: 1 };
    expect(
      settle(
        s,
        s.balls,
        { first: 9, rail: false, pots: [{ n: 9, p: 0 }] },
        shot,
      ).solidSeat,
    ).toBe(1);
    expect(
      settle(s, s.balls, { first: 1, rail: true, pots: [{ n: 8, p: 2 }] }, shot)
        .winner,
    ).toBe(1);
    const end = {
      ...s,
      solidSeat: 0,
      balls: [ball(0, 100, 100), ball(8, 200, 100)],
    };
    expect(
      settle(
        end,
        end.balls,
        { first: 8, rail: false, pots: [{ n: 8, p: 2 }] },
        shot,
      ).winner,
    ).toBe(0);
    const ten = { ...rack(10), shots: 1 };
    const after = settle(
      ten,
      ten.balls.filter((b) => b.n !== 10),
      { first: 1, rail: false, pots: [{ n: 10, p: 2 }] },
      { ...shot, called: 10 },
    );
    expect(after.winner).toBe(null);
    expect(after.balls.filter((b) => b.n === 10)).toHaveLength(1);
  });
  it("awards a legal nine-ball combination and handles a scratch with ball in hand", () => {
    const s = rack(9);
    expect(
      settle(
        s,
        s.balls,
        { first: 1, rail: false, pots: [{ n: 9, p: 0 }] },
        shot,
      ).winner,
    ).toBe(0);
    const foul = settle(
      s,
      s.balls.filter((b) => b.n),
      { first: 1, rail: true, pots: [{ n: 0, p: 0 }] },
      shot,
    );
    expect(foul.hand).toBe(true);
    expect(foul.turn).toBe(1);
    expect(clearSpot(foul.balls, s.balls[1])).toBe(false);
  });
  it.each([8, 9, 10] as Mode[])(
    "plays a private %i-ball table with two independent seats",
    async (mode) => {
      const db = new TestD1(),
        code = "ABCD5321",
        cmd = (user: string, body: unknown) =>
          poolRoom(db, user, code, body, !!body);
      const host = await cmd("a", { op: "create", mode });
      expect(host.joined).toBe(false);
      const guest = await cmd("b", { op: "join" });
      expect(guest.seat).toBe(1);
      await expect(cmd("c", { op: "join" })).rejects.toThrow();
      const move = { op: "shoot", revision: guest.revision, shot };
      await expect(cmd("b", move)).rejects.toThrow();
      const after = await cmd("a", move);
      expect(after.last?.before.shots).toBe(0);
      expect((await cmd("b", null)).state).toEqual(after.state);
      await expect(cmd("a", move)).rejects.toThrow();
      db.sqlite.close();
    },
  );
});

it('creates Easy computer tables, enforces computer turns and ends a rack for both seats',async()=>{
 const db=new TestD1(),code='1234ABCD';
 const first=await poolRoom(db,'guest:a',code,{op:'create',mode:9,computer:true,difficulty:'easy'},true);
 expect(first.computer).toBe(true);expect(first.joined).toBe(true);
 await expect(poolRoom(db,'guest:a',code,{op:'tick'},true)).rejects.toThrow();
 const ended=await poolRoom(db,'guest:a',code,{op:'end'},true);
 expect(ended.state.winner).toBe(1);expect(ended.state.message).toBe('Game ended');
 await expect(poolRoom(db,'guest:a',code,{op:'shoot',revision:ended.revision,shot:{angle:0,power:.8,called:1,pocket:0}},true)).rejects.toThrow();
 db.sqlite.close();
});

it('grants one billiards crate after seven verified computer wins and opens it once',async()=>{
 const {EconomyStore}=await import('../server/economy');
 const db=new TestD1(),economy=new EconomyStore(db),principal='member:11111111-1111-4111-8111-111111111111';
 await economy.ensureMember({principal},{wallet:{points:0,owned:[],equipped:{}},awards:[]});
 for(let i=1;i<=7;i++){
  const result={code:i.toString(16).padStart(8,'0'),computer:true,seat:0,state:{winner:0,message:'Rack complete',shots:20}};
  await economy.settleBilliards(principal,result,[principal,'computer']);
  await economy.settleBilliards(principal,result,[principal,'computer']);
 }
 const snapshot=await economy.read({principal});
 expect(snapshot.rewardCrates!.billiards.unopened).toBe(1);
 expect(snapshot.dailyPlay!.games.find(g=>g.game==='billiards')!.completed).toBe(7);
 const crateId=snapshot.rewardCrates!.billiards.available[0].id;
 const opened=await economy.command({principal},{operation:'open_reward_crate',collection:'billiards',crateId});
 expect(opened.receipt.itemId).toMatch(/^billiards-(table|cue)-/);
 const repeated=await economy.command({principal},{operation:'open_reward_crate',collection:'billiards',crateId});
 expect(repeated.wallet.points).toBe(opened.wallet.points);
 db.sqlite.close();
});
