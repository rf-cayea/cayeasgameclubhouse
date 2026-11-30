import {
  computerShot,
  clearSpot,
  play,
  rack,
  type Mode,
  type Shot,
  type Table,
} from "../src/lib/billiards";
import {EconomyStore} from './economy';
import { RummyError } from "../src/lib/rummy-protocol";
import type { D1Binding } from "./database";

export interface PoolView {
  code: string;
  seat: number;
  joined: boolean;
  computer?:boolean;
  revision: number;
  state: Table;
  last: { before: Table; shot: Shot } | null;
}
interface Room extends Omit<PoolView, "seat" | "joined"> {
  members: string[];
  readyAt: number;
  publicUntil?:number;
  computer?:boolean;
  difficulty?:'easy'|'hard';
}
const schema =
  "CREATE TABLE IF NOT EXISTS billiards_rooms(code TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL)";
export async function poolRoom(
  db: D1Binding,
  principal: string,
  code: string,
  body: unknown,
  write: boolean,
): Promise<PoolView> {
  if (!/^[A-F0-9]{8}$/.test(code))
    throw new RummyError("Enter the eight-character table code.");
  const input = (body ?? {}) as Record<string, unknown>;
  if (write && input.op === "create") {
    if (![8, 9, 10].includes(Number(input.mode)))
      throw new RummyError("Choose a pool mode.");
    await db.prepare(schema).run();
    const room: Room = {
      code,
      revision: 0,
      state: rack(Number(input.mode) as Mode),
      last: null,
      members: input.computer===true?[principal,'computer']:[principal],
      readyAt: 0,
      publicUntil:input.public?Date.now()+120000:0,
      computer:input.computer===true,
      difficulty:input.difficulty==='easy'?'easy':'hard',
    };
    await db
      .prepare("INSERT OR IGNORE INTO billiards_rooms VALUES(?,0,?)")
      .bind(code, JSON.stringify(room))
      .run();
  }
  let row;
  try {
    row = await db
      .prepare("SELECT data FROM billiards_rooms WHERE code=?")
      .bind(code)
      .first<{ data: string }>();
  } catch (error) {
    if (!String(error).includes("no such table")) throw error;
  }
  if (!row) throw new RummyError("Table code not found.", 404);
  const room = JSON.parse(row.data) as Room,
    prev = room.revision;
  let seat = room.members.indexOf(principal);
  if (write && input.op === "join" && seat < 0 && room.members.length === 1) {
    seat = 1;
    room.members.push(principal);
    room.revision++;
  }
  if (seat < 0) throw new RummyError("That table is occupied or private.", 403);
  if(write&&input.op==='heartbeat'&&seat===0&&room.publicUntil&&room.members.length<2){room.publicUntil=Date.now()+120000;room.revision++;}
  if(write&&input.op==='end'&&room.state.winner===null){
    room.state={...room.state,winner:1-seat,message:'Game ended',shots:room.state.shots};
    room.last=null;room.revision++;
  }
  if (write && (input.op === "shoot"||input.op==='tick')) {
    if (
      input.revision !== prev ||
      (input.op==='tick'?(!room.computer||room.state.turn!==1):seat !== room.state.turn) ||
      room.members.length !== 2 ||
      room.state.winner !== null ||
      Date.now() < room.readyAt
    )
      throw new RummyError("Wait for your turn.", 409);
    const shot = input.op==='tick'?computerShot(room.state,room.difficulty):input.shot as Shot;
    if (
      !shot ||
      !Number.isFinite(shot.angle) ||
      !Number.isFinite(shot.power) ||
      shot.power < 0 ||
      shot.power > 1 ||
      !Number.isInteger(shot.pocket) ||
      shot.pocket < 0 ||
      shot.pocket > 5 ||
      !Number.isInteger(shot.called) ||
      shot.called < 1 ||
      shot.called > 15 ||
      (shot.place &&
        (!room.state.hand || !clearSpot(room.state.balls, shot.place)))
    )
      throw new RummyError("Choose a valid shot.");
    const result = play(room.state, shot, true);
    room.last = { before: room.state, shot };
    room.state = result.state;
    room.revision++;
    room.readyAt = Date.now() + result.frames.length * 25;
  }
  if (prev !== room.revision) {
    const updated = await db
      .prepare(
        "UPDATE billiards_rooms SET data=?,revision=? WHERE code=? AND revision=? RETURNING code",
      )
      .bind(JSON.stringify(room), room.revision, code, prev)
      .first();
    if (!updated) throw new RummyError("The table changed. Try again.", 409);
  }
  if(room.state.winner!==null)await new EconomyStore(db).settleBilliards(principal,{...room,seat},room.members);
  return {
    code,
    seat,
    computer:room.computer,
    joined: room.members.length === 2,
    revision: room.revision,
    state: room.state,
    last: room.last,
  };
}
