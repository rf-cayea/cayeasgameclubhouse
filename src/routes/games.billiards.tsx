import {GameShare} from '@/components/GameShare';
import { useClubhouse } from "@/lib/clubhouse";
import { equippedPool } from "@/lib/billiards-designs";
import { BilliardsCollection } from "@/components/BilliardsCollection";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { GameHeader, GamePanel } from "@/components/GameChrome";
import { BilliardsTable } from "@/components/BilliardsTable";
import {
  rack,
  targets,
  clearSpot,
  computerShot,
  play,
  type Shot,
  type Table,
  type Ball,
  type Mode,
  type Point,
} from "@/lib/billiards";
import type { PoolView } from "../../server/billiards-rooms";
import { supabase } from "@/integrations/supabase/client";
import { fetchWithSession } from "@/lib/auth-fetch";
import "@/styles/billiards.css";
export const Route = createFileRoute("/games/billiards")({
  validateSearch:(s:Record<string,unknown>)=>({room:typeof s.room==='string'&&/^[A-F0-9]{8}$/i.test(s.room)?s.room.toUpperCase():undefined}),
  head: () => ({
    meta: [{ title: "Clubhouse Billiards · Cayea’s Game Clubhouse" }],
  }),
  component: Pool,
});
type Opponent = "Computer" | "Pass & play" | "Online";
const defaults: Record<Mode, string> = {
  8: "Solids and stripes",
  9: "Lowest ball first",
  10: "Call your pocket",
};
async function request(code: string, body?: unknown): Promise<PoolView> {
  const init: RequestInit = {
    method: body ? "POST" : "GET",
    credentials: "same-origin",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  };
  const auth = await supabase?.auth.getSession();
  if (auth?.error) throw auth.error;
  const session = auth?.data.session,
    url = "/api/billiards/" + code;
  const response = session
    ? await fetchWithSession(url, init, session)
    : await fetch(url, init);
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Table connection failed.");
  return result;
}
function Pool() {
  const incoming=Route.useSearch().room;
  const navigate=Route.useNavigate();

  const {wallet,user}=useClubhouse();
  const [collection,setCollection]=useState(false);
  const [difficulty,setDifficulty]=useState<'easy'|'hard'>('easy');
  const [mode, setMode] = useState<Mode>(8),
    [op, setOp] = useState<Opponent>("Computer"),
    [state, setState] = useState<Table | null>(null);
  const [room, setRoom] = useState<PoolView | null>(null),
    [code, setCode] = useState(incoming??""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [aim, setAim] = useState(0),
    [power, setPower] = useState(0),
    [frame, setFrame] = useState<Ball[] | null>(null),
    [rules, setRules] = useState(false);
  const [placing, setPlacing] = useState(false),
    [place, setPlace] = useState<Point | undefined>(),
    [called, setCalled] = useState(1),
    [pocket, setPocket] = useState(2);
  const portrait = true;
  const revision = useRef(-1),
    raf = useRef(0),
    epoch = useRef(0),
    pull = useRef<{ id: number; x: number; value: number } | null>(null),
    lock = useRef(false);
  useEffect(() => {
    return () => {
      epoch.current++;
      cancelAnimationFrame(raf.current);
    };
  }, []);
  function resetShot(next: Table) {
    setAim(0);
    setPlace(undefined);
    setPlacing(false);
    setPower(0);
    setCalled(targets(next)[0]);
    pull.current = null;
  }
  function animate(before: Table, shot: Shot, server?: Table) {
    cancelAnimationFrame(raf.current);
    const result = play(before, shot, true),
      next = server ?? result.state;
    const start = performance.now();
    setFrame(result.frames[0]);
    lock.current = true;
    const advance = (now: number) => {
      const i = Math.floor((now - start) / 25);
      if (i < result.frames.length) {
        setFrame(result.frames[i]);
        raf.current = requestAnimationFrame(advance);
      } else {
        setFrame(null);
        setState(next);
        resetShot(next);
        lock.current = false;
      }
    };
    raf.current = requestAnimationFrame(advance);
  }
  function accept(v: PoolView, initial = false) {
    if (v.revision <= revision.current && !initial) return;
    revision.current = v.revision;
    setRoom(v);
    setError("");
    if (!initial && v.last) {
      setState(v.last.before);
      animate(v.last.before, v.last.shot, v.state);
    } else {
      setState(v.state);
      resetShot(v.state);
    }
  }
  async function connect(join: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    const id = join
        ? code.trim().toUpperCase()
        : crypto.randomUUID().slice(0, 8).toUpperCase(),
      generation = epoch.current;
    try {
      const v = await request(
        id,
        join ? { op: "join" } : { op: "create", mode,computer:op==="Computer",difficulty },
      );
      if (generation === epoch.current) {
        accept(v, true);
        setMode(v.state.mode);
        setCode(id);
      }
    } catch (e) {
      if (generation === epoch.current) setError((e as Error).message);
    } finally {
      if (generation === epoch.current) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  const latestJoined=useRef(false);latestJoined.current=!!room?.joined;
  useEffect(()=>{if(!incoming)return;setOp('Online');setCode(incoming);const timer=setTimeout(()=>void connect(true),0);return()=>clearTimeout(timer);},[incoming]);
  useEffect(() => {
    if (!room || room.state.winner !== null) return;
    const generation=epoch.current;
    let stopped = false,
      reading = false;
    const id = room.code;
    const poll = setInterval(async () => {
      if (reading || document.hidden) return;
      reading = true;
      try {
        if(!latestJoined.current)await request(id,{op:'heartbeat'});
        const v = await request(id);
        if (!stopped&&generation===epoch.current) {
          accept(v);
          setError("");
        }
      } catch (e) {
        if (!stopped) setError((e as Error).message);
      } finally {
        reading = false;
      }
    }, 1500);
    return () => {
      stopped = true;
      clearInterval(poll);
    };
  }, [room?.code, room?.state.winner]);
  const preview = useMemo(() => state ?? rack(mode), [state, mode]);
  const view = useMemo(
    () =>
      place
        ? {
            ...preview,
            balls: preview.balls.map((b) => (b.n ? b : { ...b, ...place })),
          }
        : preview,
    [preview, place],
  );
  const bot = !!state && op === "Computer" && state.turn === 1,
    waiting = !!room && !room.joined;
  const active =
    !!state &&
    state.winner === null &&
    !frame &&
    !busy &&
    !bot &&
    !waiting &&
    (!room || room.seat === state.turn);
  const legal = targets(preview),
    callNeeded =
      preview.shots > 0 &&
      (preview.mode === 10 || (preview.mode === 8 && legal[0] === 8));
  useEffect(() => {
    if (!bot || !state || frame || state.winner !== null || rules) return;
    const id = setTimeout(() => {
      if (!lock.current&&room){
        lock.current=true;
        void request(room.code,{op:'tick',revision:room.revision}).then(accept).catch(e=>{lock.current=false;setError(e.message);});
      }
    }, 750);
    return () => clearTimeout(id);
  }, [state, bot, frame, rules, room?.revision]);
  async function shoot(strength: number) {
    if (!state || !active || lock.current || placing || strength < 0.025)
      return;
    const shot: Shot = { angle: aim, power: strength, place, called, pocket };
    setPower(0);
    if (!room) {
      animate(state, shot);
      return;
    }
    lock.current = true;
    setBusy(true);
    const generation = epoch.current;
    try {
      const v = await request(room.code, {
        op: "shoot",
        revision: room.revision,
        shot,
      });
      if (generation === epoch.current) accept(v);
    } catch (e) {
      if (generation === epoch.current) {
        setError((e as Error).message);
        lock.current = false;
      }
    } finally {
      if (generation === epoch.current) setBusy(false);
    }
  }
  async function endGame(){
    if(room&&state?.winner===null){
      try{await request(room.code,{op:'end'});}catch(e){setError((e as Error).message);return;}
    }
    exit();
  }
  function exit() {
    epoch.current++;
    cancelAnimationFrame(raf.current);
    revision.current = -1;
    lock.current = false;
    pull.current = null;
    setBusy(false);
    setRoom(null);
    void navigate({search:{room:undefined},replace:true});
    setState(null);
    setFrame(null);
    setError("");
    setPlace(undefined);
    setPower(0);
  }
  const name = (seat: number) =>
    op === "Online"
      ? seat === room?.seat
        ? "You"
        : "Opponent"
      : op === "Computer"
        ? seat
          ? "Computer"
          : "You"
        : "Player " + (seat + 1);
  const turn =
    state?.winner != null
      ? name(state.winner) + " won the rack"
      : waiting
        ? "Waiting for player 2"
        : frame
          ? "Balls in motion"
          : state
            ? name(state.turn) + " to shoot"
            : "";
  const powerValue = (x: number, width: number) =>
    Math.min(
      1,
      Math.max(0, (x - (pull.current?.x ?? x)) / Math.max(50, width * 0.68)),
    );
  return (
    <div className="game-viewport pool-scene">
      <GameHeader emotes={{game:'billiards',userId:user?.id??null ,roomCode:room?.computer?null:room?.code}} title="Clubhouse Billiards" shareRoomCode={room&&!room.computer&&!room.joined&&state?.winner===null?room.code:undefined}>
        <button onClick={() => setCollection(true)}>Tables &amp; cues</button>
        <button onClick={() => setRules(true)}>Controls &amp; rules</button>
        <a href="/matchmaking?game=billiards">Match Making</a>{state && <button onClick={()=>void endGame()}>Leave table</button>}
      </GameHeader>
      {collection && <GamePanel title="Billiards tables & cues" close={()=>setCollection(false)}><BilliardsCollection/></GamePanel>}
      {!state ? (
        <main className="pool-lobby">
          <div className="pool-emblem" aria-hidden="true">
            <i>8</i>
          </div>
          <h2>Clubhouse Billiards</h2>
          <fieldset>
            <legend>Game mode</legend>
            <div>
              {([8, 9, 10] as Mode[]).map((n) => (
                <button
                  key={n}
                  aria-pressed={mode === n}
                  onClick={() => setMode(n)}
                >
                  {n}-Ball<small>{defaults[n]}</small>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Opponent</legend>
            <div>
              {(["Computer", "Pass & play", "Online"] as Opponent[]).map(
                (o) => (
                  <button
                    key={o}
                    aria-pressed={op === o}
                    onClick={() => setOp(o)}
                  >
                    {o}
                  </button>
                ),
              )}
            </div>
          </fieldset>
          <label>Computer difficulty <select aria-label="Computer difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value as 'easy'|'hard')}><option value="easy">Easy</option><option value="hard">Hard</option></select></label><button
            className="pool-primary"
            disabled={busy}
            onClick={() => {
              if (op === "Online"||op==="Computer") void connect(false);
              else {
                const s = rack(mode);
                setState(s);
                resetShot(s);
              }
            }}
          >
            {op === "Online" ? "Create private table" : "Break the rack"}
          </button>
          {op === "Online" && (
            <div className="pool-join">
              <input
                value={code}
                maxLength={8}
                aria-label="Private table code"
                placeholder="Table code"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button
                disabled={busy || !/^[A-F0-9]{8}$/.test(code)}
                onClick={() => void connect(true)}
              >
                Join table
              </button>
            </div>
          )}
          <button className="pool-link" onClick={() => setRules(true)}>
            Controls &amp; house rules
          </button>
          {error && <p role="alert">{error}</p>}
        </main>
      ) : (
        <main className="pool-play">
          <header className="pool-score">
            <div>
              <small>
                {state.mode}-BALL {room ? " · " + room.code : ""}
              </small>
              <strong>{turn}</strong>
            </div>
            <div>
              {waiting
                ? "Share the table code"
                : state.mode === 8
                  ? state.solidSeat === null
                    ? "Open table"
                    : state.solidSeat === state.turn
                      ? "Solids"
                      : "Stripes"
                  : "First contact · " + legal[0]}
              <small>{state.message}</small>
            </div>
          </header>
          <div className="pool-surface">
            <BilliardsTable
              {...equippedPool(wallet)}
              state={view}
              balls={frame ?? view.balls}
              aim={aim}
              active={active}
              portrait={portrait}
              placing={placing}
              showCall={callNeeded && active}
              pocket={pocket}
              onAim={setAim}
              onPlace={(p) => {
                if (clearSpot(view.balls, p)) {
                  setPlace({ x: p.x, y: p.y });
                  setPlacing(false);
                  setError("");
                } else setError("Place the cue ball on clear cloth.");
              }}
              onPocket={setPocket}
              power={power}
            />
          </div>
          <div className="pool-console">{state.winner===null&&<button className="pool-link" onClick={()=>void endGame()}>Leave table</button>}
            {state.winner !== null ? (
              <button className="pool-primary" onClick={exit}>
                Back to pool lobby
              </button>
            ) : waiting ? (
              <div className="multiplayer-room-code"><strong>Invite player 2 with code {room!.code}</strong><GameShare path="/games/billiards" roomCode={room!.code} label="Share table invitation"/></div>
            ) : (
              <>
                <div className="pool-adjust">
                  <button
                    disabled={!active}
                    aria-label="Fine aim left"
                    onClick={() => setAim(aim - 0.0026)}
                  >
                    ↶
                  </button>
                  <span>Fine aim</span>
                  <button
                    disabled={!active}
                    aria-label="Fine aim right"
                    onClick={() => setAim(aim + 0.0026)}
                  >
                    ↷
                  </button>
                  {state.hand && active && (
                    <button onClick={() => setPlacing(!placing)}>
                      {placing ? "Cancel placement" : "Place cue ball"}
                    </button>
                  )}
                  {callNeeded && active && (
                    <>
                      {state.mode === 10 && (
                        <select
                          aria-label="Called ball"
                          value={called}
                          onChange={(e) => setCalled(+e.target.value)}
                        >
                          {state.balls
                            .filter((b) => b.n)
                            .map((b) => (
                              <option key={b.n} value={b.n}>
                                Ball {b.n}
                              </option>
                            ))}
                        </select>
                      )}
                      <select
                        aria-label="Called pocket"
                        value={pocket}
                        onChange={(e) => setPocket(+e.target.value)}
                      >
                        {[0, 1, 2, 3, 4, 5].map((p) => (
                          <option key={p} value={p}>
                            Pocket {p + 1}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
                <button
                  className="pool-pull"
                  aria-label="Drag right and release to shoot. Keyboard arrows set power and Enter shoots."
                  disabled={!active || placing}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      setPower((v) =>
                        Math.min(
                          1,
                          Math.max(
                            0,
                            v + (e.key === "ArrowRight" ? 0.05 : -0.05),
                          ),
                        ),
                      );
                    }
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void shoot(power);
                    }
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || pull.current) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pull.current = { id: e.pointerId, x: e.clientX, value: 0 };
                    setPower(0);
                  }}
                  onPointerMove={(e) => {
                    if (pull.current?.id === e.pointerId) {
                      const v = powerValue(
                        e.clientX,
                        e.currentTarget.clientWidth,
                      );
                      pull.current.value = v;
                      setPower(v);
                    }
                  }}
                  onPointerUp={(e) => {
                    if (pull.current?.id === e.pointerId) {
                      const v = powerValue(
                        e.clientX,
                        e.currentTarget.clientWidth,
                      );
                      pull.current = null;
                      setPower(0);
                      void shoot(v);
                    }
                  }}
                  onPointerCancel={() => {
                    pull.current = null;
                    setPower(0);
                  }}
                  onLostPointerCapture={() => {
                    if (pull.current) {
                      pull.current = null;
                      setPower(0);
                    }
                  }}
                >
                  <i style={{ width: power * 100 + "%" }} />
                  <b>
                    {power
                      ? Math.round(power * 100) + "% · Release to shoot"
                      : "Pull right for power"}
                  </b>
                </button>
                <small>
                  {placing
                    ? "Tap clear cloth to place the cue ball"
                    : active
                      ? "Tap or drag to aim · pull and release to shoot"
                      : bot
                        ? "Computer is lining up"
                        : room
                          ? "Private two-player table"
                          : "Let the balls settle"}
                </small>
              </>
            )}
            {error && <span role="alert">{error}</span>}
          </div>
        </main>
      )}
      {rules && (
        <GamePanel
          title="Pool controls & house rules"
          close={() => setRules(false)}
        >
          <p>
            Tap the cloth or drag toward your target. Use the curved arrows for
            a fine adjustment. The dotted line follows the cue ball, gold shows
            the object ball, and white shows cue-ball deflection. Pull the power
            bar from left to right and release to strike. Slide back to zero to
            cancel.
          </p>
          <p>
            A scratch, missing the legal first ball, or failing to pocket a ball
            or reach a cushion after contact gives your opponent ball in hand.
            Use Place cue ball, then tap clear cloth.
          </p>
          <h3>8-Ball</h3>
          <p>
            The table stays open after the break. Your first legal group ball
            afterward assigns solids or stripes. Clear your group, choose a
            pocket, then sink the 8. An early 8, a foul on the 8 when pocketed,
            or the wrong pocket loses the rack. An 8 on the break is spotted.
          </p>
          <h3>9-Ball</h3>
          <p>
            Hit the lowest numbered ball first. Any legal pocket keeps your
            turn. A legal combination on the 9 wins. A fouled 9 returns to the
            table.
          </p>
          <h3>10-Ball</h3>
          <p>
            Hit the lowest ball first. After the break, select the ball and
            pocket before shooting. A called make keeps your turn. Win by
            calling and pocketing the 10 as the last ball. An early or uncalled
            10 is spotted.
          </p>
        </GamePanel>
      )}
    </div>
  );
}
