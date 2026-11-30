import { randomBytes } from "node:crypto";
import {
  deal,
  discard,
  peg,
  showHand,
  botDiscard,
  canPeg,
  pegScore,
  type Cribbage,
} from "../src/lib/cribbage";
import type { D1Binding } from "./database";
import { EconomyStore } from "./economy";
import { RummyError } from "../src/lib/rummy-protocol";
export interface CribRoom {
  code: string;
  revision: number;
  seat: number;
  count: number;
  state: Cribbage;
  waiting: boolean;
  computer?: boolean;
}
interface Stored {
  code: string;
  revision: number;
  members: string[];
  state: Cribbage;
  waiting: boolean;
  publicUntil: number;
  computer?: boolean;
}
export const cribSchema =
  "CREATE TABLE IF NOT EXISTS cribbage_rooms(code TEXT PRIMARY KEY,revision INTEGER NOT NULL,data TEXT NOT NULL)";
export async function cribRoom(
  db: D1Binding,
  principal: string,
  input: Record<string, unknown>,
): Promise<CribRoom> {
  await db.prepare(cribSchema).run();
  let code = String(input.code ?? "");
  if (input.op === "create") {
    code = randomBytes(4).toString("hex").toUpperCase();
    const seats = input.seats === 2 ? 2 : 3,
      r: Stored = {
        code,
        revision: 0,
        members: input.computer
          ? [
              principal,
              ...Array.from({ length: seats - 1 }, (_, i) => "computer:" + i),
            ]
          : [principal],
        state: deal(seats),
        waiting: !input.computer,
        computer: input.computer === true,
        publicUntil: input.public ? Date.now() + 120000 : 0,
      };
    await db
      .prepare("INSERT INTO cribbage_rooms VALUES(?,0,?)")
      .bind(code, JSON.stringify(r))
      .run();
  }
  if (!/^[A-F0-9]{8}$/.test(code))
    throw new RummyError("Enter an eight-character room code.");
  const row = await db
    .prepare("SELECT data FROM cribbage_rooms WHERE code=?")
    .bind(code)
    .first<{ data: string }>();
  if (!row) throw new RummyError("Table not found.", 404);
  const r = JSON.parse(row.data) as Stored,
    previous = r.revision;
  let seat = r.members.indexOf(principal);
  if (
    input.op === "join" &&
    seat < 0 &&
    r.waiting &&
    r.members.length < r.state.seats
  ) {
    seat = r.members.length;
    r.members.push(principal);
    r.waiting = r.members.length < r.state.seats;
    r.revision++;
  }
  if (seat < 0) throw new RummyError("This private table is full.", 403);
  if (
    input.op === "tick" &&
    r.computer &&
    !r.waiting &&
    r.state.winner === null
  ) {
    const s = r.state,
      bot =
        s.phase === "discard"
          ? s.kept.findIndex((h, i) => i > 0 && !h.length)
          : s.phase === "pegging" && s.turn > 0
            ? s.turn
            : -1;
    if (bot >= 0) {
      r.state =
        s.phase === "discard"
          ? discard(s, bot, botDiscard(s, bot))
          : peg(
              s,
              canPeg(s, bot).sort(
                (a, b) =>
                  pegScore([...s.sequence, b]) - pegScore([...s.sequence, a]),
              )[0],
            );
      r.revision++;
    }
  }
  if (["discard", "peg", "show", "deal"].includes(String(input.op))) {
    if (input.revision !== r.revision || r.waiting || r.state.winner !== null)
      throw new RummyError("Refresh the table before playing.", 409);
    const s = r.state;
    if (input.op === "discard") {
      if (
        !Array.isArray(input.cards) ||
        input.cards.some((c) => typeof c !== "string")
      )
        throw new RummyError("Select cards to discard.");
      r.state = discard(s, seat, input.cards as string[]);
    }
    if (input.op === "peg") {
      if (seat !== s.turn) throw new RummyError("Wait for your turn.", 409);
      r.state = peg(s, typeof input.card === "string" ? input.card : undefined);
    }
    if (input.op === "show") r.state = showHand(s);
    if (input.op === "deal" && s.phase === "show" && s.showIndex > s.seats)
      r.state = deal(s.seats, s);
    if (r.state === s) throw new RummyError("That move is unavailable.", 409);
    r.revision++;
  }
  if (input.op === "leave" && r.waiting && seat > 0) {
    r.members.splice(seat, 1);
    r.revision++;
  } else if (
    (input.op === "end" || input.op === "leave") &&
    r.state.winner === null
  ) {
    r.state = {
      ...r.state,
      phase: "finished",
      message: "Game ended",
      winner: seat,
    };
    r.waiting = false;
    r.revision++;
  }
  if (input.op === "heartbeat" && seat === 0 && r.waiting && r.publicUntil) {
    r.publicUntil = Date.now() + 120000;
    r.revision++;
  }
  if (r.revision !== previous) {
    const result = await db
      .prepare(
        "UPDATE cribbage_rooms SET revision=?,data=? WHERE code=? AND revision=? RETURNING code",
      )
      .bind(r.revision, JSON.stringify(r), code, previous)
      .first();
    if (!result)
      throw new RummyError("Another player acted. Refresh the table.", 409);
  }
  if (r.state.winner !== null)
    await new EconomyStore(db).settleBilliards(
      principal,
      {
        code: r.code,
        computer: r.computer,
        state: {
          winner: r.state.winner,
          message: r.state.message,
          shots: r.state.round,
        },
        seat,
      },
      r.members,
      "cribbage",
    );
  const s = structuredClone(r.state);
  s.hands = s.hands.map((h, i) => (i === seat ? h : h.map(() => "?")));
  s.kept = s.kept.map((h, i) =>
    i === seat || s.phase === "show" || s.phase === "finished"
      ? h
      : h.map(() => "?"),
  );
  if (s.phase === "discard") s.starter = "?";
  if (s.phase !== "show" && s.phase !== "finished")
    s.crib = s.crib.map(() => "?");
  return {
    code,
    seat,
    computer: r.computer,
    revision: r.revision,
    state: s,
    count: r.members.length,
    waiting: r.waiting,
  };
}
