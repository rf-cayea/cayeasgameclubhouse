import { randomUUID, randomBytes, createHash } from "node:crypto";
import {
  dealMahjong,
  removePair,
  reshuffle,
  MAHJONG_LAYOUTS,
  type MahjongTile,
} from "../src/lib/mahjong";
import { RummyError } from "../src/lib/rummy-protocol";
import { EconomyStore } from "./economy";
import type { D1Binding } from "./database";
export type MahjongAction =
  { type: "pair"; a: number; b: number } | { type: "undo" | "shuffle" };
export function replayMahjong(
  layout: number,
  seed: number,
  actions: MahjongAction[],
) {
  let tiles = dealMahjong(layout, seed).tiles,
    undos = 0,
    shuffles = 0;
  const history: MahjongTile[][] = [];
  if (!Array.isArray(actions) || actions.length > 500) return false;
  for (const action of actions) {
    if (!tiles.length || !action || typeof action !== "object") return false;
    if (action.type === "pair") {
      const next = removePair(tiles, action.a, action.b);
      if (!next) return false;
      history.push(tiles);
      tiles = next;
    } else if (action.type === "undo") {
      if (++undos > 3 || !history.length) return false;
      tiles = history.pop()!;
    } else if (action.type === "shuffle") {
      if (++shuffles > 3) return false;
      const next = reshuffle(tiles, seed + shuffles * 1337);
      if (!next) return false;
      tiles = next;
      history.length = 0;
    } else return false;
  }
  return tiles.length === 0;
}
export async function mahjongCommand(
  db: D1Binding,
  principal: string,
  input: Record<string, unknown>,
) {
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS mahjong_runs(id TEXT PRIMARY KEY,principal TEXT NOT NULL,layout INTEGER NOT NULL,seed INTEGER NOT NULL,expires INTEGER NOT NULL,proof TEXT)",
    )
    .run();
  if (input.op === "start") {
    const layout = Number(input.layout);
    if (!Number.isInteger(layout) || !MAHJONG_LAYOUTS[layout])
      throw new RummyError("Choose a Mahjong layout.");
    const id = randomUUID(),
      seed = randomBytes(4).readUInt32LE(),
      expires = Date.now() + 7200000;
    // Validate a deal before creating its reward challenge.
    dealMahjong(layout, seed);
    await db
      .prepare("INSERT INTO mahjong_runs VALUES(?,?,?,?,?,NULL)")
      .bind(id, principal, layout, seed, expires)
      .run();
    return { id, layout, seed, expires };
  }
  if (
    input.op !== "complete" ||
    typeof input.id !== "string" ||
    !Array.isArray(input.actions) ||
    input.actions.length > 500
  )
    throw new RummyError("Send a valid Mahjong replay.");
  const r = await db
    .prepare("SELECT * FROM mahjong_runs WHERE id=? AND principal=?")
    .bind(input.id, principal)
    .first<{
      id: string;
      layout: number;
      seed: number;
      expires: number;
      proof: string | null;
    }>();
  if (!r)
    throw new RummyError("This game belongs to a different session.", 403);
  if (r.expires < Date.now())
    throw new RummyError("This reward game expired. Start a new deal.", 409);
  const proof = createHash("sha256")
    .update(JSON.stringify(input.actions))
    .digest("hex");
  if (r.proof && r.proof !== proof)
    throw new RummyError("This game already has a different completion.", 409);
  if (!replayMahjong(r.layout, r.seed, input.actions as MahjongAction[]))
    throw new RummyError("The replay did not clear the layout legally.");
  const saved = await db
    .prepare(
      "UPDATE mahjong_runs SET proof=? WHERE id=? AND (proof IS NULL OR proof=?) RETURNING id",
    )
    .bind(proof, r.id, proof)
    .first();
  if (!saved)
    throw new RummyError("This game already has a different completion.", 409);
  if (principal.startsWith("member:"))
    await new EconomyStore(db).creditMahjong(principal, r.id);
  return { cleared: true, rewarded: principal.startsWith("member:") };
}
