import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, useMemo } from "react";
import { GameHeader, GamePanel } from "@/components/GameChrome";
import { MahjongTileArt, tileName } from "@/components/MahjongTile";
import { MahjongMusic } from "@/components/MahjongMusic";
import {
  MAHJONG_LAYOUTS,
  SHAPES,
  dealMahjong,
  freeTiles,
  removePair,
  availablePairs,
  reshuffle,
  type MahjongTile,
} from "@/lib/mahjong";
import { CLASSIC_MAHJONG, MAHJONG_SETS } from "@/lib/mahjong-designs";
import { useClubhouse } from "@/lib/clubhouse";
import { matchRequest } from "@/lib/matchmaking-api";
import { economyRequest, notifyEconomy } from "@/lib/economy-api";
import { notifyWallet } from "@/lib/clubhouse";
import type { MahjongAction } from "../../server/mahjong";
import "@/styles/mahjong.css";
export const Route = createFileRoute("/games/mahjong")({
  head: () => ({
    meta: [{ title: "Mahjong Solitaire · Cayea’s Game Clubhouse" }],
  }),
  component: MahjongPage,
});
type Run = { id: string; layout: number; seed: number; expires: number };
function MahjongPage() {
  const { user } = useClubhouse();
  return <MahjongGame key={user?.id ?? "guest"} />;
}
function MahjongGame() {
  const { user, wallet, ready, applyWallet } = useClubhouse();
  const [run, setRun] = useState<Run | null>(null),
    [tiles, setTiles] = useState<MahjongTile[]>([]),
    [actions, setActions] = useState<MahjongAction[]>([]);
  const [history, setHistory] = useState<MahjongTile[][]>([]),
    [selected, setSelected] = useState<number | null>(null),
    [hint, setHint] = useState<number[]>([]);
  const [panel, setPanel] = useState<"layouts" | "rules" | "sets" | null>(
      "layouts",
    ),
    [family, setFamily] = useState<string>("All"),
    [page, setPage] = useState(0),
    [tileSize, setTileSize] = useState<"fit" | "large" | "extra">("large");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [completed, setCompleted] = useState(false);
  const boardViewport = useRef<HTMLDivElement>(null);
  const [boardSpace, setBoardSpace] = useState({ width: 0, height: 0 });
  const requestBusy = useRef(false),
    generation = useRef(0);
  const design =
    MAHJONG_SETS.find(
      (d) =>
        wallet?.owned.includes(d.id) && wallet.equipped.mahjong_tiles === d.id,
    ) ?? CLASSIC_MAHJONG;
  const free = new Set(freeTiles(tiles).map((t) => t.id)),
    pairs = availablePairs(tiles);
  const undos = actions.filter((a) => a.type === "undo").length,
    shuffles = actions.filter((a) => a.type === "shuffle").length;
  const positions = useMemo(
      () => (run ? dealMahjong(run.layout, run.seed).tiles : []),
      [run?.id],
    ),
    minX = Math.min(0, ...positions.map((t) => t.x)),
    maxX = Math.max(1, ...positions.map((t) => t.x)),
    minY = Math.min(0, ...positions.map((t) => t.y)),
    maxY = Math.max(1, ...positions.map((t) => t.y)),
    maxZ = Math.max(0, ...positions.map((t) => t.z));
  const width = (maxX - minX) * 20 + 52 + maxZ * 4,
    height = (maxY - minY) * 27 + 70 + maxZ * 5;
  useEffect(() => {
    const viewport = boardViewport.current;
    if (!viewport) return;
    const measure = () => setBoardSpace({ width: viewport.clientWidth, height: viewport.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    measure();
    return () => observer.disconnect();
  }, [run?.id, !!tiles.length]);
  const fitScale = Math.min(boardSpace.width / width, boardSpace.height / height) || 1;
  const boardScale = tileSize === "fit" ? fitScale : Math.max(fitScale, tileSize === "extra" ? 1.3 : 1);
  const boardWidth = Math.max(boardSpace.width, width * boardScale);
  const boardHeight = Math.max(boardSpace.height, height * boardScale);
  useEffect(() => {
    const viewport = boardViewport.current;
    if (viewport) {
      viewport.scrollLeft = (boardWidth - viewport.clientWidth) / 2;
      viewport.scrollTop = (boardHeight - viewport.clientHeight) / 2;
    }
  }, [run?.id, tileSize, boardSpace.width]);
  async function start(id: number) {
    if (requestBusy.current) return;
    requestBusy.current = true;
    setBusy(true);
    setError("");
    const epoch = ++generation.current;
    try {
      const next = await matchRequest<Run>("/api/mahjong", user?.id ?? null, {
        op: "start",
        layout: id,
      });
      if (epoch !== generation.current) return;
      setRun(next);
      setTiles(dealMahjong(id, next.seed).tiles);
      setActions([]);
      setHistory([]);
      setSelected(null);
      setHint([]);
      setCompleted(false);
      setNotice("Match two free tiles.");
      setPanel(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      requestBusy.current = false;
      setBusy(false);
    }
  }
  async function claim() {
    if (!run || requestBusy.current) return;
    requestBusy.current = true;
    setBusy(true);
    setError("");
    const epoch = generation.current;
    try {
      const result = await matchRequest<{ rewarded: boolean }>(
        "/api/mahjong",
        user?.id ?? null,
        { op: "complete", id: run.id, actions },
      );
      if (epoch !== generation.current) return;
      setCompleted(true);
      setNotice(
        result.rewarded
          ? "Layout cleared · +30 Mahjong points. Your daily match bonus is ready in Rewards."
          : "Layout cleared! Sign in before your next game to earn rewards.",
      );
      notifyEconomy();
      notifyWallet();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      requestBusy.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (run && !tiles.length && !completed && !requestBusy.current)
      void claim();
  }, [tiles.length, run?.id]);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  function choose(id: number) {
    if (!free.has(id) || busy) return;
    setHint([]);
    if (selected === id) {
      setSelected(null);
      return;
    }
    if (selected !== null) {
      const next = removePair(tiles, selected, id);
      if (next) {
        setHistory([...history, tiles]);
        setTiles(next);
        setActions([...actions, { type: "pair", a: selected, b: id }]);
        setSelected(null);
        setNotice("Pair removed.");
        return;
      }
    }
    setSelected(id);
    setNotice(tileName(tiles.find((t) => t.id === id)!.face) + " selected.");
  }
  function undo() {
    if (!history.length || undos >= 3 || busy) return;
    setTiles(history.at(-1)!);
    setHistory(history.slice(0, -1));
    setActions([...actions, { type: "undo" }]);
    setSelected(null);
    setHint([]);
    setNotice("Last pair restored.");
  }
  function shuffle() {
    if (!run || shuffles >= 3 || busy) return;
    const next = reshuffle(tiles, run.seed + (shuffles + 1) * 1337);
    if (!next) {
      setError(
        "The remaining stack cannot be reshuffled. Undo a pair or restart the layout.",
      );
      return;
    }
    setTiles(next);
    setActions([...actions, { type: "shuffle" }]);
    setHistory([]);
    setHint([]);
    setSelected(null);
    setError("");
    setNotice("Tiles reshuffled into a solvable arrangement.");
  }
  async function equip(id: string) {
    if (!user) return;
    setBusy(true);
    try {
      const result = await economyRequest<{
        wallet: NonNullable<typeof wallet>;
      }>({ operation: "equip", slot: "mahjong_tiles", itemId: id }, user.id);
      applyWallet(user.id, result.wallet);
      notifyEconomy();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const layouts = MAHJONG_LAYOUTS.filter(
    (l) => family === "All" || l.family === family,
  );
  return (
    <div className="game-viewport mahjong-scene">
      <GameHeader emotes={{game:'mahjong',userId:user?.id??null}} title="Mahjong Solitaire" music={false}>
        <button onClick={() => setPanel("layouts")}>Choose layout</button>
        <button onClick={() => setPanel("sets")}>Tile collection</button>
        <button onClick={() => setPanel("rules")}>Rules</button>
        {run && (
          <button
            onClick={() => {
              generation.current++;
              setRun(null);
              setTiles([]);
              setPanel("layouts");
            }}
          >
            Leave game
          </button>
        )}
      </GameHeader>
      <main className="mahjong-main">
        <header className="mahjong-status">
          <div>
            <strong>
              {run ? MAHJONG_LAYOUTS[run.layout].name : "Mahjong Solitaire"}
            </strong>
            <span>
              {run
                ? tiles.length + " tiles · " + pairs.length + " free pairs"
                : "120 layouts · twenty collectible tile themes"}
            </span>
          </div>
          <MahjongMusic />
        </header>
        {!run ? (
          <section className="mahjong-welcome">
            <div className="mahjong-sample">
              {[0, 9, 18].map((face) => (
                <MahjongTileArt key={face} face={face} design={design} />
              ))}
            </div>
            <button className="btn-gold" onClick={() => setPanel("layouts")}>
              Choose a layout
            </button>
          </section>
        ) : tiles.length ? (
          <>
            <div className="mahjong-view-tools">
              <label>Tile size
                <select value={tileSize} onChange={(e) => setTileSize(e.target.value as typeof tileSize)}>
                  <option value="fit">Fit board</option>
                  <option value="large">Large</option>
                  <option value="extra">Extra large</option>
                </select>
              </label>
              <span id="mahjong-pan-help">{tileSize === "fit" ? "Whole board view" : "Swipe or scroll the board to see more tiles."}</span>
            </div>
            <div ref={boardViewport} className="mahjong-board-scroll" tabIndex={0}
              role="region" aria-label="Scrollable Mahjong board" aria-describedby="mahjong-pan-help">
              <div className="mahjong-board-canvas" style={{ width: boardWidth, height: boardHeight }}>
              <svg
                className="mahjong-board"
                viewBox={"0 0 " + width + " " + height}
                aria-label="Mahjong Solitaire playing board"
                style={{ width: width * boardScale, height: height * boardScale }}
              >
                {[...tiles]
                  .sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x)
                  .map((t) => (
                    <g
                      key={t.id}
                      role="button"
                      tabIndex={free.has(t.id) ? 0 : -1}
                      aria-label={
                        tileName(t.face) +
                        (free.has(t.id) ? " · free" : " · blocked")
                      }
                      aria-disabled={!free.has(t.id)}
                      aria-pressed={selected === t.id}
                      transform={
                        "translate(" +
                        ((t.x - minX) * 20 + 8 + t.z * 4) +
                        " " +
                        ((t.y - minY) * 27 + 8 + (maxZ - t.z) * 5) +
                        ")"
                      }
                      onClick={() => choose(t.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          choose(t.id);
                        }
                      }}
                      className={
                        "mahjong-piece" +
                        (!free.has(t.id) ? " is-blocked" : "") +
                        (selected === t.id ? " is-selected" : "") +
                        (hint.includes(t.id) ? " is-hint" : "")
                      }
                    >
                      <rect
                        x="-1.5"
                        y="-1.5"
                        width="43"
                        height="59"
                        rx="6"
                        className="mahjong-outline"
                      />
                      <svg width="40" height="56">
                        <MahjongTileArt face={t.face} design={design} />
                      </svg>
                    </g>
                  ))}
              </svg>
              </div>
            </div>
            <footer className="mahjong-controls">
              <button
                className="btn-ghost-gold"
                disabled={!pairs.length || busy}
                onClick={() => {
                  setHint(pairs[0]);
                  setNotice("Highlighted tiles are a free matching pair.");
                }}
              >
                Hint
              </button>
              <button
                className="btn-ghost-gold"
                disabled={!history.length || undos >= 3 || busy}
                onClick={undo}
              >
                Undo · {3 - undos}
              </button>
              <button
                className="btn-ghost-gold"
                disabled={shuffles >= 3 || busy}
                onClick={shuffle}
              >
                Shuffle · {3 - shuffles}
              </button>
              <button
                className="btn-ghost-gold"
                disabled={busy}
                onClick={() => void start(run.layout)}
              >
                Restart
              </button>
            </footer>
            {!pairs.length && (
              <p className="mahjong-no-pairs">
                No matching free pairs. Try Undo or Shuffle.
              </p>
            )}
          </>
        ) : (
          <section className="mahjong-win">
            <h2>Layout cleared</h2>
            <p>{notice}</p>
            {error && (
              <button
                className="btn-gold"
                disabled={busy}
                onClick={() => void claim()}
              >
                Retry reward claim
              </button>
            )}
            <button className="btn-gold" onClick={() => setPanel("layouts")}>
              Choose your next layout
            </button>
            <Link to="/rewards" hash="daily-play">
              Daily match rewards
            </Link>
          </section>
        )}
        {!!tiles.length && (
          <p className="mahjong-notice" role="status">
            {selected !== null && tiles.find((t) => t.id === selected) && <MahjongTileArt face={tiles.find((t) => t.id === selected)!.face} design={design} />}
            <span>{notice}</span>
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </main>
      {panel && (
        <GamePanel
          title={
            panel === "layouts"
              ? "Choose a Mahjong layout"
              : panel === "sets"
                ? "Mahjong tile collection"
                : "Mahjong Solitaire rules"
          }
          close={() => setPanel(null)}
        >
          {panel === "layouts" ? (
            <>
              <p>
                120 layouts built from 15 familiar silhouettes and eight terrace
                arrangements per family. Turtle uses the classic 144-tile
                formation. Every new deal has a complete solution path.
              </p>
              <label>
                Layout family
                <select
                  value={family}
                  onChange={(e) => {
                    setFamily(e.target.value);
                    setPage(0);
                  }}
                >
                  <option>All</option>
                  {SHAPES.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <div className="mahjong-layouts">
                {layouts.slice(page * 12, page * 12 + 12).map((l) => (
                  <button
                    key={l.id}
                    disabled={busy || !ready}
                    onClick={() => void start(l.id)}
                  >
                    <LayoutPreview id={l.id} />
                    <strong>{l.name}</strong>
                  </button>
                ))}
              </div>
              <div className="mahjong-pager">
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <span>
                  {page + 1} / {Math.ceil(layouts.length / 12)}
                </span>
                <button
                  disabled={(page + 1) * 12 >= layouts.length}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            </>
          ) : panel === "sets" ? (
            <>
              <p>
                Ivory Chinese is included. Collect three matching fragments to
                unlock each themed portrait tile set. Mahjong crates are earned
                every seven verified layout clears and contain CH Cash, one
                tile-set fragment, and collectible-card booster progress.
              </p>
              <button
                disabled={busy || design.id === CLASSIC_MAHJONG.id}
                onClick={() => void equip(CLASSIC_MAHJONG.id)}
              >
                Equip Ivory Chinese
              </button>
              <div className="mahjong-collection">
                {MAHJONG_SETS.map((d) => (
                  <article key={d.id}>
                    <div>
                      {[0, 10, 20].map((face) => (
                        <MahjongTileArt key={face} face={face} design={d} />
                      ))}
                    </div>
                    <strong>{d.name}</strong>
                    <button
                      disabled={
                        busy ||
                        !wallet?.owned.includes(d.id) ||
                        design.id === d.id
                      }
                      onClick={() => void equip(d.id)}
                    >
                      {design.id === d.id
                        ? "Equipped"
                        : wallet?.owned.includes(d.id)
                          ? "Equip"
                          : "Collect fragments"}
                    </button>
                  </article>
                ))}
              </div>
              <Link to="/rewards">Open reward crates</Link>
            </>
          ) : (
            <>
              <p>
                Remove all tiles by matching pairs. A free tile has no tile
                overlapping it from above and at least one open long side, left
                or right. Only free tiles can be selected.
              </p>
              <p>
                Match identical circles, bamboo, characters, winds and dragons.
                Any flower matches any other flower. Any season matches any
                other season. Flowers and seasons form separate groups. Each
                themed set preserves these same matching categories and number
                markings.
              </p>
              <p>
                Hints highlight a legal pair. You have three undos and three
                shuffles per deal. Shuffling preserves the remaining faces and
                creates a solution path when the stack allows it. Choose Zoom
                tiles for larger faces, then scroll the table. A newly dealt
                board is solvable, but your choices can still leave no moves.
              </p>
              <p>
                Two original Chinese-style music arrangements use synthesized
                plucked-string and flute timbres. Choose a song, then tap Music.
                Volume follows Clubhouse audio settings.
              </p>
              <p>
                Signed-in players earn 30 Mahjong points for a verified clear.
                Complete one layout to unlock the daily match CH Cash bonus. Seven
                clears earn a Mahjong reward crate. Replays count. Cribbage and
                Mahjong points and fragments also participate in random login
                rewards.
              </p>
            </>
          )}
        </GamePanel>
      )}
    </div>
  );
}
import { layout } from "@/lib/mahjong";
function LayoutPreview({ id }: { id: number }) {
  const p = layout(id),
    min = Math.min(...p.map((t) => t.x)),
    max = Math.max(...p.map((t) => t.x)),
    maxY = Math.max(...p.map((t) => t.y));
  return (
    <svg
      viewBox={"0 0 " + (max - min + 3) * 4 + " " + (maxY + 3) * 5}
      aria-hidden="true"
    >
      {p.map((t) => (
        <rect
          key={t.id}
          x={(t.x - min) * 4 + t.z}
          y={t.y * 5 + t.z}
          width="7"
          height="9"
          rx="1"
          fill={
            ["#c3d2a6", "#e5d3a3", "#f1e4c6", "#ffffff", "#ffe4aa"][t.z % 5]
          }
          stroke="#264b43"
          strokeWidth=".5"
        />
      ))}
    </svg>
  );
}
