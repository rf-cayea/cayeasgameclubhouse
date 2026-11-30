import { createFileRoute, Link } from "@tanstack/react-router";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { GameHeader, GamePanel } from "@/components/GameChrome";
import { GameShare } from "@/components/GameShare";
import { MancalaPiece } from "@/components/MancalaArtwork";
import { MancalaBoardArtwork } from "@/components/MancalaBoardArtwork";
import { MancalaCollection } from "@/components/MancalaCollection";
import {
  CLASSIC_MANCALA,
  CLASSIC_MANCALA_BOARD,
  MANCALA_BOARDS,
  MANCALA_PIECES,
} from "@/lib/mancala-designs";
import {
  newMancala,
  moveMancala,
  legalPits,
  sideFor,
  mancalaComputer,
  MANCALA_VARIANTS,
  type MancalaVariant,
  type MancalaState,
  type MancalaFrame,
} from "@/lib/mancala";
import { matchRequest } from "@/lib/matchmaking-api";
import { useClubhouse } from "@/lib/clubhouse";
import type { MancalaRoom } from "../../server/mancala-rooms";
import "@/styles/mancala.css";
const MancalaCrates = lazy(() =>
  import("@/components/DiceCrateRewards").then((m) => ({
    default: () => <m.RewardCrates collection="mancala" />,
  })),
);
export const Route = createFileRoute("/games/mancala")({
  validateSearch: (s: Record<string, unknown>) => ({
    room:
      typeof s.room === "string" && /^[A-F0-9]{8}$/i.test(s.room)
        ? s.room.toUpperCase()
        : undefined,
  }),
  head: () => ({ meta: [{ title: "Clubhouse Mancala" }] }),
  component: MancalaPage,
});
function MancalaPage() {
  const { user } = useClubhouse();
  return <MancalaGame key={user?.id ?? "guest"} />;
}
function MancalaGame() {
  const { user, wallet, ready } = useClubhouse(),
    incoming = Route.useSearch().room,
    navigate = Route.useNavigate();
  const [variant, setVariant] = useState<MancalaVariant>("classic"),
    [style, setStyle] = useState("Computer"),
    [level, setLevel] = useState<"easy" | "hard">("easy");
  const [state, setState] = useState<MancalaState | null>(null),
    [room, setRoom] = useState<MancalaRoom | null>(null),
    [frame, setFrame] = useState<MancalaFrame | null>(null);
  const [panel, setPanel] = useState<"rules" | "collection" | "crates" | null>(
      null,
    ),
    [code, setCode] = useState(incoming ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("Choose a nonempty pit on your side."),
    [cooling, setCooling] = useState(false);
  const revision = useRef(-1),
    epoch = useRef(0),
    pending = useRef(false),
    live = useRef<MancalaRoom | null>(null),
    raf = useRef(0),
    deadline = useRef(0);
  live.current = room;
  const design =
    MANCALA_PIECES.find(
      (d) =>
        wallet?.owned.includes(d.id) && wallet.equipped.mancala_pieces === d.id,
    ) ?? CLASSIC_MANCALA;
  const board =
    MANCALA_BOARDS.find(
      (d) =>
        wallet?.owned.includes(d.id) && wallet.equipped.mancala_board === d.id,
    ) ?? CLASSIC_MANCALA_BOARD;
  useEffect(
    () => () => {
      epoch.current++;
      cancelAnimationFrame(raf.current);
    },
    [],
  );
  function animate(before: MancalaState, pit: number, server?: MancalaState) {
    const result = moveMancala(before, pit);
    if (!result) return;
    setState(before);
    setMessage("Sowing pieces…");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState(server ?? result.state);
      setFrame(null);
      setMessage(result.message);
      return;
    }
    const start = performance.now(),
      duration = Math.min(3500, result.frames.length * 140);
    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= duration) {
        setFrame(null);
        setState(server ?? result.state);
        setMessage(result.message);
        return;
      }
      setFrame(
        result.frames[
          Math.min(
            result.frames.length - 1,
            Math.floor((elapsed / duration) * result.frames.length),
          )
        ],
      );
      raf.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(raf.current);
    setFrame(result.frames[0]);
    raf.current = requestAnimationFrame(tick);
  }
  function accept(next: MancalaRoom, initial = false) {
    deadline.current = Date.now() + next.readyIn;
    setCooling(next.readyIn > 0);
    if (!initial && next.revision <= revision.current) return;
    revision.current = next.revision;
    setRoom(next);
    if (!initial && next.last && next.state.moves !== live.current?.state.moves)
      animate(next.last.before, next.last.pit, next.state);
    else if (!frame) {
      setState(next.state);
      if (next.count < 2) setMessage("Waiting for your opponent.");
    }
  }
  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(
      () => setCooling(false),
      Math.max(20, deadline.current - Date.now() + 30),
    );
    return () => clearTimeout(timer);
  }, [cooling, room?.revision]);
  async function command(input: Record<string, unknown>, initial = false) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const generation = epoch.current;
    try {
      const next = await matchRequest<MancalaRoom>(
        "/api/mancala",
        user?.id ?? null,
        {
          ...input,
          code: input.code ?? room?.code,
          revision: room?.revision,
          requestId: crypto.randomUUID(),
        },
      );
      if (generation === epoch.current) {
        accept(next, initial);
        setVariant(next.state.variant);
        setLevel(next.level);
      }
    } catch (e) {
      if (generation === epoch.current) setError((e as Error).message);
    } finally {
      pending.current = false;
      if (generation === epoch.current) setBusy(false);
    }
  }
  useEffect(() => {
    if (!incoming || !ready) return;
    setStyle("Online");
    const timer = setTimeout(
      () => void command({ op: "join", code: incoming }, true),
      0,
    );
    return () => clearTimeout(timer);
  }, [incoming, ready]);
  useEffect(() => {
    if (!room || room.state.winner !== null) return;
    let stop = false,
      reading = false;
    const generation = epoch.current;
    const timer = setInterval(async () => {
      if (reading || pending.current || document.hidden) return;
      reading = true;
      try {
        const current = live.current!;
        if (current.count === 1 && current.seat === 0 && current.publicUntil)
          await matchRequest("/api/mancala", user?.id ?? null, {
            op: "heartbeat",
            code: current.code,
          });
        const next = await matchRequest<MancalaRoom>(
          "/api/mancala?code=" + current.code,
          user?.id ?? null,
        );
        if (!stop && generation === epoch.current) accept(next);
      } catch (e) {
        if (!stop && generation === epoch.current)
          setError((e as Error).message);
      } finally {
        reading = false;
      }
    }, 1600);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [room?.code, room?.state.winner]);
  useEffect(() => {
    if (
      !state ||
      !room?.computer ||
      state.turn !== 1 ||
      state.winner !== null ||
      frame ||
      busy ||
      cooling ||
      panel
    )
      return;
    const timer = setTimeout(() => void command({ op: "tick" }), 700);
    return () => clearTimeout(timer);
  }, [state, room?.revision, frame, busy, cooling, panel]);
  const waiting = !!room && room.count < 2,
    bot = !!room?.computer && state?.turn === 1;
  const canPlay =
    !!state &&
    state.winner === null &&
    !waiting &&
    !frame &&
    !busy &&
    !cooling &&
    !bot &&
    (!room || room.seat === state.turn);
  const shown = frame?.pits ?? state?.pits ?? newMancala().pits,
    valid = new Set(state ? legalPits(state) : []);
  function move(pit: number) {
    if (!state || !canPlay) return;
    if (room) void command({ op: "move", pit });
    else animate(state, pit);
  }
  async function leave() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      if (room && room.state.winner === null)
        await matchRequest("/api/mancala", user?.id ?? null, {
          op: "leave",
          code: room.code,
        });
      epoch.current++;
      cancelAnimationFrame(raf.current);
      live.current = null;
      revision.current = -1;
      setRoom(null);
      setState(null);
      setFrame(null);
      setCooling(false);
      void navigate({ search: { room: undefined }, replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const name = (i: number) =>
    room?.computer
      ? i
        ? "Computer"
        : "You"
      : style === "Pass & play"
        ? "Player " + (i + 1)
        : i === room?.seat
          ? "You"
          : "Opponent";
  const winner = state?.winner,
    status =
      winner !== null && winner !== undefined
        ? winner === "draw"
          ? "A draw"
          : name(winner) + " wins"
        : waiting
          ? "Waiting for player 2"
          : frame
            ? "Sowing pieces…"
            : bot
              ? "Computer is choosing a pit"
              : canPlay
                ? name(state!.turn) + " · choose a pit"
                : state
                  ? name(state.turn) + " to play"
                  : "";
  function pieces(count: number, store = false) {
    return Array.from({ length: Math.min(count, store ? 30 : 14) }, (_, i) => {
      const angle = i * 2.39996,
        radius =
          Math.sqrt((i + 0.5) / Math.max(1, Math.min(count, store ? 30 : 14))) *
          36;
      return (
        <span
          key={i}
          style={{
            left: 50 + Math.cos(angle) * radius + "%",
            top: 48 + Math.sin(angle) * radius * (store ? 1.1 : 0.85) + "%",
            transform:
              "translate(-50%,-50%) rotate(" + ((i * 47) % 360) + "deg)",
          }}
        >
          <MancalaPiece design={design} size={store ? 18 : 22} />
        </span>
      );
    });
  }
  function pit(i: number) {
    const mine = state && sideFor(state.turn).includes(i),
      own = i < 6,
      order = own ? i : 12 - i;
    return (
      <button
        key={i}
        className={
          "mancala-pit" +
          (canPlay && valid.has(i) ? " is-legal" : "") +
          (frame?.at === i ? " is-last" : "")
        }
        style={
          {
            "--col": order + 2,
            "--row": own ? 2 : 1,
            "--mobile-col": own ? 1 : 2,
            "--mobile-row": order + 2,
          } as CSSProperties
        }
        disabled={!canPlay || !valid.has(i)}
        onClick={() => move(i)}
        aria-label={
          name(own ? 0 : 1) +
          " pit " +
          (own ? i + 1 : i - 6) +
          " · " +
          shown[i] +
          (shown[i] === 1 ? " piece" : " pieces")
        }
      >
        <span className="mancala-stones" aria-hidden="true">
          {pieces(shown[i])}
        </span>
        <b>{shown[i]}</b>
        {canPlay && mine && (
          <span className="mancala-pit-label">Pit {order + 1}</span>
        )}
      </button>
    );
  }
  return (
    <div className="game-viewport mancala-scene">
      <GameHeader emotes={{game:'mancala',userId:user?.id??null ,roomCode:room?.computer?null:room?.code}}
        title="Clubhouse Mancala"
        shareRoomCode={waiting ? room?.code : undefined}
      >
        <button onClick={() => setPanel("rules")}>Rules</button>
        <button onClick={() => setPanel("crates")}>Reward crates</button>
        <button onClick={() => setPanel("collection")}>
          Boards &amp; pieces
        </button>
        <Link to="/matchmaking" search={{ game: "mancala" }}>
          Match Making
        </Link>
        {state && (
          <button disabled={busy} onClick={() => void leave()}>
            Leave table
          </button>
        )}
      </GameHeader>
      {!state ? (
        <main className="mancala-setup clubhouse-setup">
          <div className="mancala-intro-pieces">
            {[MANCALA_PIECES[0], MANCALA_PIECES[2], MANCALA_PIECES[16]].map(
              (d) => (
                <MancalaPiece key={d.id} design={d} size={65} />
              ),
            )}
          </div>
          <h2>Clubhouse Mancala</h2>
          <label>
            Variation
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as MancalaVariant)}
            >
              {Object.entries(MANCALA_VARIANTS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Opponent
            <select value={style} onChange={(e) => setStyle(e.target.value)}>
              <option>Computer</option>
              <option>Pass &amp; play</option>
              <option>Online</option>
            </select>
          </label>
          {style === "Computer" && (
            <label>
              Computer difficulty
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as "easy" | "hard")}
              >
                <option value="easy">Easy</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          )}
          <button
            className="btn-gold"
            disabled={busy || !ready}
            onClick={() => {
              if (style === "Pass & play") {
                setState(newMancala(variant));
                setMessage("Player 1 chooses a pit.");
              } else
                void command(
                  {
                    op: "create",
                    variant,
                    computer: style === "Computer",
                    level,
                  },
                  true,
                );
            }}
          >
            {style === "Online" ? "Create private table" : "Play Mancala"}
          </button>
          {style === "Online" && (
            <div className="mancala-join">
              <input
                aria-label="Mancala room code"
                placeholder="Room code"
                value={code}
                maxLength={8}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button
                className="btn-ghost-gold"
                disabled={busy || !ready || !/^[A-F0-9]{8}$/.test(code)}
                onClick={() => void command({ op: "join", code }, true)}
              >
                Join table
              </button>
            </div>
          )}
          <div className="mancala-setup-actions">
            <Link to="/matchmaking" search={{ game: "mancala" }}>
              Match Making
            </Link>
            <button onClick={() => setPanel("collection")}>
              Browse 45 collectibles
            </button>
            <button onClick={() => setPanel("rules")}>How to play</button>
          </div>
          {error && <p role="alert">{error}</p>}
        </main>
      ) : (
        <main className="mancala-play">
          <header className="mancala-status">
            <strong>{status}</strong>
            <span>
              {MANCALA_VARIANTS[state.variant]}
              {room ? " · " + room.code : ""}
            </span>
          </header>
          <div
            className={"mancala-table" + (room?.seat === 1 ? " flipped" : "")}
            aria-label={board.name + " Mancala playing board"}
            style={
              {
                "--board-base": board.base,
                "--board-dark": board.dark,
                "--board-light": board.light,
                "--board-accent": board.accent,
              } as CSSProperties
            }
          >
            <MancalaBoardArtwork design={board} surface />
            {[13, 6].map((store, i) => (
              <div
                key={store}
                className={
                  "mancala-store store-" +
                  store +
                  (frame?.at === store ? " is-last" : "")
                }
              >
                <span>
                  {name(i === 0 ? 1 : 0) === "You"
                    ? "Your store"
                    : name(i === 0 ? 1 : 0) + "’s store"}
                </span>
                <div className="mancala-store-pieces" aria-hidden="true">
                  {pieces(shown[store], true)}
                </div>
                <b>{shown[store]}</b>
              </div>
            ))}
            {Array.from({ length: 6 }, (_, i) => pit(12 - i))}
            {Array.from({ length: 6 }, (_, i) => pit(i))}
          </div>
          <p className="mancala-message" role="status">
            {frame?.hand
              ? frame.hand +
                (frame.hand === 1 ? " piece" : " pieces") +
                " in hand · sowing counterclockwise"
              : message}
          </p>
          <footer className="mancala-actions">
            {waiting && (
              <>
                <span>Room {room!.code} · share an open seat</span>
                <GameShare
                  path="/games/mancala"
                  roomCode={room!.code}
                  label="Share table invitation"
                />
              </>
            )}
            <button
              className="btn-ghost-gold"
              disabled={busy}
              onClick={() => void leave()}
            >
              Leave table
            </button>
            <button
              className="btn-ghost-gold"
              onClick={() => setPanel("collection")}
            >
              Boards &amp; pieces
            </button>
          </footer>
          {error && <p role="alert">{error}</p>}
        </main>
      )}
      {panel && (
        <GamePanel
          title={
            panel === "rules"
              ? "Mancala rules"
              : panel === "crates"
                ? "Mancala reward crates"
                : "Mancala boards & pieces"
          }
          close={() => setPanel(null)}
        >
          {panel === "crates" ? (
            <Suspense fallback={<p>Loading Mancala rewards…</p>}>
              <MancalaCrates />
            </Suspense>
          ) : panel === "collection" ? (
            <MancalaCollection />
          ) : (
            <>
              <h3>Classic Kalah</h3>
              <p>
                Six small pits belong to each player, with a large store at each
                end. Begin with four pieces in every small pit. Choose any
                nonempty pit on your side, lift all its pieces, and sow one at a
                time counterclockwise. Include your own store and skip your
                opponent’s store.
              </p>
              <p>
                If your last piece lands in your store, take another turn. If it
                lands in an empty pit on your side and the opposite pit contains
                pieces, capture that last piece and all the opposite pieces into
                your store. If the opposite pit is empty, no capture occurs.
              </p>
              <p>
                When either row becomes empty, the game ends immediately. Each
                player sweeps the pieces remaining on their side into their own
                store. Most pieces wins. Equal stores make a draw.
              </p>
              <h3>Deep Kalah</h3>
              <p>
                The same capture and extra-turn rules, starting with six pieces
                per pit for 72 pieces and longer sowing chains.
              </p>
              <h3>Avalanche</h3>
              <p>
                Start with four per pit. If the final piece lands in a small pit
                containing more than one piece, pick up that whole pit and
                continue sowing. This relay works on either side. A final
                landing in your store gives another turn. A final landing in a
                small pit with exactly one piece ends your turn. Avalanche uses
                relay sowing with no opposite-pit captures. Empty-row sweeping
                and winning work as in Kalah.
              </p>
              <h3>Controls and collection</h3>
              <p>
                Tap or click a glowing nonempty pit to play. Wait for the sowing
                animation before the next move. For online players, your side
                faces you: left column with the bottom store on a phone, or
                bottom row with the right store on a wide screen. Shared-device
                games keep Player 1 on that side.
              </p>
              <p>
                Play computers on Easy or Hard, share one device, or create a
                private online table. Match Making lets you host a public table
                for any variation. Use Share table invitation or invite a
                Clubhouse friend through the PWA. Leave table ends your current
                table and returns to setup.
              </p>
              <p>
                Carved Walnut and River Glass are included. Collect fifteen
                boards and thirty gem and marble designs with earned Clubhouse
                CH Cash or matching crate fragments. Three matching fragments
                unlock a collectible. All three variations share your
                collection. Earn one Mancala crate per seven full computer wins
                or five wins against signed-in real players. Ties, abandoned
                tables, guest games and pass-and-play do not count. Mancala
                boards and pieces can also appear as random fragments in daily
                login crates.
              </p>
            </>
          )}
        </GamePanel>
      )}
    </div>
  );
}
