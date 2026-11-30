import { EconomyStore } from "./economy";
import { randomBytes } from "node:crypto";
import {
  newMancala,
  moveMancala,
  mancalaComputer,
  MANCALA_VARIANTS,
  type MancalaState,
  type MancalaVariant,
} from "../src/lib/mancala";
import type { D1Binding } from "./database";
import { RummyError } from "../src/lib/rummy-protocol";
export const MANCALA_SCHEMA =
  "CREATE TABLE IF NOT EXISTS mancala_rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL)";
interface Stored {
  code: string;
  revision: number;
  members: string[];
  computer: boolean;
  level: "easy" | "hard";
  state: MancalaState;
  publicUntil: number;
  readyAt: number;
  last: { before: MancalaState; pit: number; sequence: number } | null;
  action?: { id: string; principal: string; payload?: string };
}
export interface MancalaRoom extends Omit<
  Stored,
  "members" | "action" | "readyAt"
> {
  count: number;
  seat: number;
  readyIn: number;
}
export async function mancalaRoom(
  db: D1Binding,
  principal: string,
  input: Record<string, unknown>,
): Promise<MancalaRoom> {
  await db.prepare(MANCALA_SCHEMA).run();
  let code = String(input.code ?? "").toUpperCase();
  if (input.op === "create") {
    if (!Object.hasOwn(MANCALA_VARIANTS, String(input.variant)))
      throw new RummyError("Choose a Mancala variation.");
    code = randomBytes(4).toString("hex").toUpperCase();
    const computer = input.computer === true,
      r: Stored = {
        code,
        revision: 0,
        members: computer ? [principal, "computer"] : [principal],
        computer,
        level: input.level === "easy" ? "easy" : "hard",
        state: newMancala(input.variant as MancalaVariant),
        publicUntil: input.public ? Date.now() + 120000 : 0,
        readyAt: 0,
        last: null,
      };
    await db
      .prepare("INSERT INTO mancala_rooms VALUES(?,0,?)")
      .bind(code, JSON.stringify(r))
      .run();
  }
  if (!/^[A-F0-9]{8}$/.test(code))
    throw new RummyError("Enter the eight-character room code.");
  const row = await db
    .prepare("SELECT data FROM mancala_rooms WHERE code=?")
    .bind(code)
    .first<{ data: string }>();
  if (!row) throw new RummyError("This table is no longer available.", 404);
  const r = JSON.parse(row.data) as Stored,
    prior = r.revision;
  let seat = r.members.indexOf(principal);
  if (
    input.op === "join" &&
    seat < 0 &&
    r.members.length === 1 &&
    r.state.winner === null
  ) {
    r.members.push(principal);
    seat = 1;
    r.revision++;
  }
  if (seat < 0)
    throw new RummyError("This private table is full or closed.", 403);
  const duplicate =
    typeof input.requestId === "string" &&
    r.action?.id === input.requestId &&
    r.action.principal === principal;
  const payload = JSON.stringify({
    op: input.op,
    pit: input.pit,
    revision: input.revision,
  });
  if (duplicate && r.action?.payload && r.action.payload !== payload)
    throw new RummyError(
      "This move ID already belongs to another action.",
      409,
    );
  if (!duplicate && (input.op === "move" || input.op === "tick")) {
    if (
      typeof input.requestId !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(input.requestId)
    )
      throw new RummyError("A unique move ID is required.");
    if (
      input.revision !== r.revision ||
      r.members.length !== 2 ||
      r.state.winner !== null ||
      Date.now() < r.readyAt ||
      (input.op === "move"
        ? r.state.turn !== seat
        : !r.computer || r.state.turn !== 1)
    )
      throw new RummyError(
        "Wait for your turn and let the pieces settle.",
        409,
      );
    const pit =
      input.op === "tick"
        ? mancalaComputer(r.state, r.level === "hard")
        : Number(input.pit);
    const result = moveMancala(r.state, pit);
    if (!result) throw new RummyError("Choose one of your nonempty pits.");
    r.last = { before: r.state, pit, sequence: result.state.moves };
    r.state = result.state;
    r.readyAt = Date.now() + Math.min(3500, result.frames.length * 140);
    r.action = { id: input.requestId, principal, payload };
    r.revision++;
  }
  if (input.op === "leave" && r.state.winner === null) {
    r.state = { ...r.state, winner: (1 - seat) as 0 | 1 };
    r.last = null;
    r.publicUntil = 0;
    r.revision++;
  }
  if (
    input.op === "heartbeat" &&
    seat === 0 &&
    r.publicUntil &&
    r.members.length === 1
  ) {
    r.publicUntil = Date.now() + 120000;
    r.revision++;
  }
  if (prior !== r.revision) {
    const result = await db
      .prepare(
        "UPDATE mancala_rooms SET revision=?,data=? WHERE code=? AND revision=? RETURNING code",
      )
      .bind(r.revision, JSON.stringify(r), code, prior)
      .first();
    if (!result)
      throw new RummyError("The table changed. Refresh and try again.", 409);
  }
  // Only a fully played board can count, never a leave or a local pass-and-play game.
  if (
    r.state.winner !== null &&
    r.last !== null &&
    (r.computer || r.members.every((member) => member.startsWith("member:")))
  )
    await new EconomyStore(db).settleBilliards(
      principal,
      {
        code: r.code,
        computer: r.computer,
        seat,
        state: {
          winner: r.state.winner,
          message: "Mancala complete",
          shots: r.state.moves,
        },
      },
      r.members,
      "mancala",
    );
  return {
    code: r.code,
    revision: r.revision,
    computer: r.computer,
    level: r.level,
    state: r.state,
    publicUntil: r.publicUntil,
    last: r.last,
    count: r.members.length,
    seat,
    readyIn: Math.max(0, r.readyAt - Date.now()),
  };
}
