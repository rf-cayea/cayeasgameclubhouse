import { randomInt, randomUUID, createHash } from "node:crypto";
import {
  SOLITAIRE_MODES,
  newSolitaire,
  moveSolitaire,
  type SolitaireAction,
  type SolitaireMode,
  type SolitaireState,
} from "../src/lib/solitaire";
import type { D1Binding } from "./database";
import { RummyError } from "../src/lib/rummy-protocol";
import { EconomyStore } from "./economy";
export async function solitaireCommand(
  db: D1Binding,
  principal: string,
  input: Record<string, unknown>,
) {
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS solitaire_runs(id TEXT PRIMARY KEY,principal TEXT NOT NULL,initial TEXT NOT NULL,created_at INTEGER NOT NULL,proof TEXT)",
    )
    .run();
  if (input.op === "start") {
    if (
      !Object.hasOwn(SOLITAIRE_MODES, String(input.mode)) ||
      ![1, 3].includes(Number(input.draw))
    )
      throw new RummyError("Choose a Solitaire mode and stock draw.");
    const id = randomUUID(),
      initial = newSolitaire(
        input.mode as SolitaireMode,
        Number(input.draw) as 1 | 3,
        () => randomInt(0, 0x100000000) / 0x100000000,
      );
    await db
      .prepare("INSERT INTO solitaire_runs VALUES(?,?,?,?,NULL)")
      .bind(id, principal, JSON.stringify(initial), Date.now())
      .run();
    return { id, initial };
  }
  if (
    input.op !== "complete" ||
    typeof input.id !== "string" ||
    !Array.isArray(input.actions) ||
    !input.actions.length ||
    input.actions.length > 10000
  )
    throw new RummyError("Send a valid Solitaire move history.");
  const run = await db
    .prepare(
      "SELECT initial,proof FROM solitaire_runs WHERE id=? AND principal=?",
    )
    .bind(input.id, principal)
    .first<{ initial: string; proof: string | null }>();
  if (!run)
    throw new RummyError(
      "This deal belongs to another player or session.",
      403,
    );
  const proof = createHash("sha256")
    .update(JSON.stringify(input.actions))
    .digest("hex");
  if (run.proof && run.proof !== proof)
    throw new RummyError(
      "This deal already has a different verified completion.",
      409,
    );
  let state = JSON.parse(run.initial) as SolitaireState;
  for (const action of input.actions) {
    let next: SolitaireState | null = null;
    try {
      next = moveSolitaire(state, action as SolitaireAction);
    } catch {}
    if (!next)
      throw new RummyError("The Solitaire replay contains an illegal move.");
    state = next;
  }
  if (!state.won)
    throw new RummyError("Clear the complete deal before collecting its win.");
  const saved = await db
    .prepare(
      "UPDATE solitaire_runs SET proof=? WHERE id=? AND (proof IS NULL OR proof=?) RETURNING id",
    )
    .bind(proof, input.id, proof)
    .first();
  if (!saved)
    throw new RummyError("This deal has a different completion.", 409);
  await new EconomyStore(db).creditSolitaire(principal, input.id, state.mode);
  return { verified: true, mode: state.mode };
}
