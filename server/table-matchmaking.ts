import {canastaRoom,CANASTA_SCHEMA} from './canasta-rooms';
import { mancalaRoom, MANCALA_SCHEMA } from "./mancala-rooms";
import { MANCALA_VARIANTS } from "../src/lib/mancala";
import type { D1Binding } from "./database";
import { cribRoom, cribSchema } from "./cribbage-rooms";
import { poolRoom } from "./billiards-rooms";
export async function tableMatches(
  db: D1Binding,
  principal: string,
  game: "canasta" | "cribbage" | "billiards" | "mancala",
  input: Record<string, unknown> | null,
) {
  const table =
    game === "canasta" ? "canasta_rooms" : game === "mancala"
      ? "mancala_rooms"
      : game === "cribbage"
        ? "cribbage_rooms"
        : "billiards_rooms";
  await db
    .prepare(
      game === "canasta" ? CANASTA_SCHEMA : game === "mancala"
        ? MANCALA_SCHEMA
        : game === "cribbage"
          ? cribSchema
          : "CREATE TABLE IF NOT EXISTS billiards_rooms(code TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)",
    )
    .run();
  if (input?.op === "create") {
    if (game === "canasta") return canastaRoom(db,principal,{...input,public:true,computer:false});
    if (game === "mancala")
      return mancalaRoom(db, principal, { ...input, public: true });
    if (game === "cribbage")
      return cribRoom(db, principal, { ...input, public: true });
    const code = crypto.randomUUID().slice(0, 8).toUpperCase();
    return poolRoom(
      db,
      principal,
      code,
      { op: "create", mode: input.mode, public: true },
      true,
    );
  }
  const row = await db
    .prepare(
      "SELECT json_group_array(json_object('code',code,'data',data)) data FROM " +
        table +
        " WHERE json_extract(data,'$.publicUntil')>?",
    )
    .bind(Date.now())
    .first<{ data: string }>();
  const rooms = (
    JSON.parse(row?.data ?? "[]") as { code: string; data: string }[]
  ).flatMap((v) => {
    const r = JSON.parse(v.data),
      seats = game === "canasta" || game === "cribbage" ? r.state.seats : 2;
    if (r.state.ended || r.computer || r.state.winner !== null || r.members.length >= seats) return [];
    return [
      {
        code: v.code,
        seats,
        occupied: r.members.length,
        mode:
          game === "canasta" ? (seats === 4 ? "Partnership Canasta" : "Two-player Canasta") : game === "mancala"
            ? MANCALA_VARIANTS[r.state.variant as keyof typeof MANCALA_VARIANTS]
            : game === "cribbage"
              ? "Cribbage"
              : r.state.mode + "-Ball",
      },
    ];
  });
  return { rooms };
}
