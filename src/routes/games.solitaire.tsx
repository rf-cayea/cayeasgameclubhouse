import { matchRequest } from "@/lib/matchmaking-api";
import { notifyEconomy } from "@/lib/economy-api";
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
import { cardLabel } from "@/lib/hand-order";
import { CardArtwork, RUMMY_DECK } from "@/components/CardArtwork";
import { useClubhouse } from "@/lib/clubhouse";
import { SHARED_DECKS, ownsPlayingDeck } from "@/lib/playing-decks";
import {
  SOLITAIRE_MODES,
  newSolitaire,
  moveSolitaire,
  solitaireHint,
  sourceCards,
  exposed,
  type SolitaireState,
  type SolitaireMode,
  type SolitaireAction,
  type Place,
} from "@/lib/solitaire";
import "@/styles/solitaire.css";
const SolitaireCrates = lazy(() =>
  import("@/components/DiceCrateRewards").then((m) => ({
    default: () => <m.RewardCrates collection="solitaire" />,
  })),
);
export const Route = createFileRoute("/games/solitaire")({
  head: () => ({
    meta: [{ title: "Card Solitaire · Cayea’s Game Clubhouse" }],
  }),
  component: SolitairePage,
});
type Save = {
  current: SolitaireState;
  initial: SolitaireState;
  history: SolitaireState[];
  deckId?: string;
  runId?: string;
  actions?: SolitaireAction[];
  credited?: boolean;
};
function validSave(s: SolitaireState): boolean {
  if (
    !s ||
    !Object.hasOwn(SOLITAIRE_MODES, s.mode) ||
    ![1, 3].includes(s.draw) ||
    !Number.isInteger(s.moves) ||
    s.moves < 0 ||
    typeof s.won !== "boolean"
  )
    return false;
  if (
    !Array.isArray(s.stock) ||
    !Array.isArray(s.waste) ||
    !Array.isArray(s.layout) ||
    !Array.isArray(s.tableau) ||
    !s.tableau.every(Array.isArray) ||
    !Array.isArray(s.hidden) ||
    !Array.isArray(s.foundations) ||
    s.foundations.length !== 4 ||
    !s.foundations.every(Array.isArray) ||
    !Array.isArray(s.cells) ||
    s.cells.length !== 4
  )
    return false;
  const cards = [
    ...s.stock,
    ...s.waste,
    ...s.layout.filter(Boolean),
    ...s.tableau.flat(),
    ...s.foundations.flat(),
    ...s.cells.filter(Boolean),
  ];
  if (
    cards.length > 52 ||
    new Set(cards).size !== cards.length ||
    cards.some(
      (c) => typeof c !== "string" || !/^([A23456789TJQK])[SHDC]$/.test(c),
    )
  )
    return false;
  if (![0, 1, 2].includes(s.redeals) && s.mode === "pyramid") return false;
  return s.mode === "pyramid" || s.mode === "tripeaks"
    ? s.layout.length === 28
    : s.tableau.length === (s.mode === "klondike" ? 7 : 8) &&
        s.hidden.length === s.tableau.length &&
        s.hidden.every(
          (n, i) => Number.isInteger(n) && n >= 0 && n <= s.tableau[i].length,
        );
}
function load(key: string): Save | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      !data ||
      !validSave(data.current) ||
      !validSave(data.initial) ||
      data.current.mode !== data.initial.mode ||
      !Array.isArray(data.history) ||
      (data.runId && !Array.isArray(data.actions))
    )
      return null;
    return { ...data, history: data.history.filter(validSave).slice(-250) };
  } catch {
    return null;
  }
}
function SolitairePage() {
  const { user } = useClubhouse();
  return <SolitaireGame key={user?.id ?? "guest"} />;
}
function SolitaireGame() {
  const { user, wallet } = useClubhouse(),
    key = "clubhouse-solitaire-v1:" + (user?.id ?? "guest");
  const [save, setSave] = useState<Save | null>(() => load(key)),
    [mode, setMode] = useState<SolitaireMode>(save?.current.mode ?? "klondike"),
    [draw, setDraw] = useState<1 | 3>(save?.current.draw ?? 1),
    [deckId, setDeckId] = useState(save?.deckId ?? RUMMY_DECK.id),
    [panel, setPanel] = useState<
      "rules" | "setup" | "confirm" | "crates" | null
    >(save ? null : "setup"),
    [pending, setPending] = useState<"new" | "replay" | "leave">("new"),
    [selected, setSelected] = useState<Place | null>(null),
    [pair, setPair] = useState<number | null>(null),
    [hint, setHint] = useState<SolitaireAction | null>(null),
    [notice, setNotice] = useState(""),
    [compact, setCompact] = useState(false),
    [busy, setBusy] = useState(false),
    [rewardError, setRewardError] = useState("");
  const claiming = useRef(false);
  const s = save?.current,
    ownedDecks = SHARED_DECKS.filter((d) =>
      ownsPlayingDeck(wallet?.owned ?? [], d.id),
    ),
    deck = ownedDecks.find((d) => d.id === deckId) ?? RUMMY_DECK;
  useEffect(() => {
    try {
      if (save) localStorage.setItem(key, JSON.stringify(save));
      else localStorage.removeItem(key);
    } catch {
      setNotice(
        "This browser could not save the deal. You can keep playing in this tab.",
      );
    }
  }, [save, key]);
  function clear() {
    setSelected(null);
    setPair(null);
    setHint(null);
    setNotice("");
  }
  async function start() {
    if (busy) return;
    setBusy(true);
    setRewardError("");
    try {
      const run = await matchRequest<{ id: string; initial: SolitaireState }>(
        "/api/solitaire",
        user?.id ?? null,
        { op: "start", mode, draw },
      );
      setSave({
        initial: run.initial,
        current: run.initial,
        runId: run.id,
        actions: [],
        history: [],
        deckId,
      });
      setPanel(null);
      clear();
      window.scrollTo(0,0);
    } catch (e) {
      setRewardError(
        e instanceof Error
          ? e.message
          : "The deal could not start. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function verifyWin() {
    if (
      !save?.runId ||
      !save.current.won ||
      save.credited ||
      !user ||
      claiming.current
    )
      return;
    const run = save.runId;
    claiming.current = true;
    setRewardError("");
    try {
      await matchRequest("/api/solitaire", user.id, {
        op: "complete",
        id: run,
        actions: save.actions ?? [],
      });
      setSave((previous) =>
        previous?.runId === run ? { ...previous, credited: true } : previous,
      );
      notifyEconomy();
    } catch (e) {
      setRewardError(
        e instanceof Error
          ? e.message
          : "The win could not be verified. Retry to save the same result.",
      );
    } finally {
      claiming.current = false;
    }
  }
  useEffect(() => {
    if (s?.won && !save?.credited) void verifyWin();
  }, [s?.won, save?.runId, save?.credited]);
  function act(action: SolitaireAction) {
    if (!s || !save) return false;
    const next = moveSolitaire(s, action);
    if (!next) {
      setNotice("That move is not legal. Choose another card or destination.");
      return false;
    }
    setSave({
      ...save,
      current: next,
      history: [...save.history, s].slice(-250),
      actions: [...(save.actions ?? []), action],
    });
    clear();
    return true;
  }
  function request(kind: "new" | "replay" | "leave") {
    setPending(kind);
    setPanel("confirm");
  }
  function confirm() {
    if (pending === "new") {
      setPanel("setup");
      clear();
    } else if (pending === "replay" && save) {
      setSave({
        ...save,
        current: structuredClone(save.initial),
        history: [],
        actions: [],
      });
      setPanel(null);
      clear();
    } else {
      setSave(null);
      setPanel("setup");
      clear();
    }
  }
  function undo() {
    if (!save?.history.length) return;
    setSave({
      ...save,
      current: save.history.at(-1)!,
      history: save.history.slice(0, -1),
      actions: (save.actions ?? []).slice(0, -1),
    });
    clear();
  }
  function clickPlace(p: Place) {
    if (!s || s.won) return;
    if (selected) {
      if (
        selected.zone === p.zone &&
        selected.index === p.index &&
        selected.offset === p.offset
      ) {
        setSelected(null);
        return;
      }
      const action: SolitaireAction = {
        type: "move",
        from: selected,
        to: { zone: p.zone, index: p.index },
      };
      if (moveSolitaire(s, action)) {
        act(action);
        return;
      }
    }
    if (sourceCards(s, p).length) {
      setSelected(p);
      setHint(null);
      setNotice(
        "Card selected. Tap a tableau column, foundation or free cell to move it.",
      );
    } else setNotice("Choose a face-up card first.");
  }
  function remove(i: number) {
    if (!s) return;
    if (s.mode === "tripeaks") {
      act({ type: "remove", indices: [i] });
      return;
    }
    if (actIfLegal({ type: "remove", indices: [i] })) return;
    if (pair === i) {
      setPair(null);
      return;
    }
    if (pair !== null && actIfLegal({ type: "remove", indices: [pair, i] }))
      return;
    setPair(i);
    setHint(null);
    setNotice(
      "Choose another exposed card so the pair totals 13. Kings clear alone.",
    );
  }
  function actIfLegal(a: SolitaireAction) {
    if (s && moveSolitaire(s, a)) {
      act(a);
      return true;
    }
    return false;
  }
  function showHint() {
    if (!s) return;
    const h = solitaireHint(s);
    setHint(h);
    setSelected(null);
    setPair(null);
    setNotice(
      h
        ? h.type === "draw"
          ? "Hint: tap the stock."
          : h.type === "remove"
            ? "Hint: clear the highlighted card or pair."
            : `Hint: move the highlighted card to ${h.to.zone === "foundation" ? "its foundation" : h.to.zone === "cell" ? "a free cell" : "the highlighted column"}.`
        : "No legal moves remain. Undo a move, replay this deal or start a new one.",
    );
  }
  const same = (a: Place | null, b: Place) =>
    !!a &&
    a.zone === b.zone &&
    a.index === b.index &&
    (a.offset === undefined || a.offset === b.offset);
  function marked(p: Place) {
    return (
      same(selected, p) ||
      (hint?.type === "move" && (same(hint.from, p) || same(hint.to, p)))
    );
  }
  function card(card: string | undefined, back = false) {
    return <CardArtwork card={card} deck={deck} back={back} />;
  }
  function layoutPosition(i: number) {
    if (s?.mode === "pyramid") {
      let r = 0;
      while (i >= ((r + 1) * (r + 2)) / 2) r++;
      return { x: 3 - r / 2 + i - (r * (r + 1)) / 2, y: r };
    }
    if (i < 3) return { x: 1 + i * 3, y: 0 };
    if (i < 9)
      return { x: 0.5 + Math.floor((i - 3) / 2) * 3 + ((i - 3) % 2), y: 1 };
    if (i < 18) return { x: i - 9, y: 2 };
    return { x: -0.5 + i - 18, y: 3 };
  }
  return (
    <div className={"solitaire-scene" + (compact ? " solitaire-compact" : "")}>
      <GameHeader emotes={{game:'solitaire',userId:user?.id??null}} title="Clubhouse Card Solitaire">
        <button onClick={() => setPanel("crates")}>
          Poker-deck reward crates
        </button>
        <Link to="/rewards" search={{ game: "solitaire" }}>
          Achievements
        </Link>
        <button onClick={() => setPanel("rules")}>Rules</button>
        <button onClick={() => (s ? request("new") : setPanel("setup"))}>
          Choose mode / new deal
        </button>
        <button onClick={() => setCompact(!compact)}>
          {compact ? "Larger cards" : "Compact cards"}
        </button>
        {s && <button onClick={() => request("leave")}>End game</button>}
      </GameHeader>
      {!s && (
        <main className="solitaire-landing">
          <h2>Four classics. One card collection.</h2>
          <p>Choose a game, select your deck and settle in.</p>
          <div>
            {Object.entries(SOLITAIRE_MODES).map(([id, name]) => (
              <button
                className="btn-gold"
                key={id}
                onClick={() => {
                  setMode(id as SolitaireMode);
                  setPanel("setup");
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </main>
      )}
      {s && (
        <main className="solitaire-play">
          <header className="solitaire-status">
            <strong>
              {SOLITAIRE_MODES[s.mode]}
              {s.mode === "klondike" ? " · Draw " + s.draw : ""}
            </strong>
            <span>
              {s.moves} {s.moves===1?"move":"moves"} ·{" "}
              {s.mode === "pyramid" || s.mode === "tripeaks"
                ? s.layout.filter((c) => c === null).length + "/28 cleared"
                : s.foundations.flat().length + "/52 home"}
            </span>
          </header>
          {s.won && (
            <section className="solitaire-win" role="status">
              <h2>You cleared {SOLITAIRE_MODES[s.mode]}!</h2>
              <p>Well played. Finished in {s.moves} {s.moves===1?"move":"moves"}.</p>
              <p>
                {save?.credited
                  ? "Verified win saved. Every five wins earns a poker-deck crate."
                  : user && save?.runId
                    ? "Verifying your win…"
                    : "Sign in before dealing to earn crates and achievements."}
              </p>
              {rewardError && (
                <>
                  <p role="alert">{rewardError}</p>
                  <button onClick={() => void verifyWin()}>
                    Retry win verification
                  </button>
                </>
              )}
              <button className="btn-gold" onClick={() => request("new")}>
                Play another deal
              </button>
            </section>
          )}
          {s.mode === "klondike" || s.mode === "freecell" ? (
            <>
              <div
                className="solitaire-top"
                style={
                  { "--cols": s.mode === "freecell" ? 8 : 7 } as CSSProperties
                }
              >
                {s.mode === "freecell" ? (
                  s.cells.map((c, i) => (
                    <button
                      key={"cell" + i}
                      className={
                        "solitaire-card solitaire-slot" +
                        (marked({ zone: "cell", index: i }) ? " is-marked" : "")
                      }
                      aria-label={
                        "Free cell " +
                        (i + 1) +
                        (c ? " · " + cardLabel(c) : " · empty")
                      }
                      onClick={() => clickPlace({ zone: "cell", index: i })}
                    >
                      {c ? (
                        card(c)
                      ) : (
                        <span>
                          Free
                          <br />
                          cell
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  <>
                    <button
                      className={
                        "solitaire-card solitaire-slot" +
                        (hint?.type === "draw" ? " is-marked" : "")
                      }
                      onClick={() => act({ type: "draw" })}
                      aria-label={
                        s.stock.length
                          ? "Draw " + s.draw + " from stock"
                          : "Recycle waste"
                      }
                      disabled={s.won || !moveSolitaire(s, { type: "draw" })}
                    >
                      {s.stock.length ? (
                        card(undefined, true)
                      ) : (
                        <span>Recycle</span>
                      )}
                      <small>{s.stock.length} stock</small>
                    </button>
                    <button
                      className={
                        "solitaire-card solitaire-slot" +
                        (marked({ zone: "waste", index: 0 })
                          ? " is-marked"
                          : "")
                      }
                      onClick={() => clickPlace({ zone: "waste", index: 0 })}
                      aria-label={
                        "Waste " +
                        (s.waste.length ? cardLabel(s.waste.at(-1)!) : "empty")
                      }
                      disabled={!s.waste.length}
                    >
                      {s.waste.length ? (
                        card(s.waste.at(-1))
                      ) : (
                        <span>Waste</span>
                      )}
                    </button>
                    <div />
                  </>
                )}
                {s.foundations.map((p, i) => (
                  <button
                    key={"foundation" + i}
                    className={
                      "solitaire-card solitaire-slot" +
                      (marked({ zone: "foundation", index: i })
                        ? " is-marked"
                        : "")
                    }
                    aria-label={
                      "Foundation " + "SHDC"[i] + " · " + (p.at(-1) ?? "empty")
                    }
                    onClick={() => clickPlace({ zone: "foundation", index: i })}
                  >
                    {p.length ? (
                      card(p.at(-1))
                    ) : (
                      <span>
                        {"♠♥♦♣"[i]}
                        <br />
                        Ace first
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div
                className="solitaire-columns"
                style={{ "--cols": s.tableau.length } as CSSProperties}
              >
                {s.tableau.map((pile, i) => (
                  <div
                    key={i}
                    className="solitaire-column"
                    style={{
                      height: `calc(var(--card-h) + ${Math.max(0, pile.length - 1)} * var(--step))`,
                    }}
                  >
                    <button
                      className={
                        "solitaire-card solitaire-slot solitaire-empty" +
                        (hint?.type === "move" &&
                        hint.to.zone === "tableau" &&
                        hint.to.index === i
                          ? " is-marked"
                          : "")
                      }
                      aria-label={"Empty column " + (i + 1)}
                      onClick={() => clickPlace({ zone: "tableau", index: i })}
                    >
                      {s.mode === "klondike" ? "King" : "Any card"}
                    </button>
                    {pile.map((c, j) => {
                      const hidden = j < s.hidden[i],
                        p: Place = { zone: "tableau", index: i, offset: j };
                      return (
                        <button
                          key={c}
                          className={
                            "solitaire-card" + (marked(p) ? " is-marked" : "")
                          }
                          style={{ top: `calc(${j} * var(--step))` }}
                          aria-label={
                            hidden
                              ? "Face-down card"
                              : cardLabel(c) +
                                " in column " +
                                (i + 1) +
                                ", card " +
                                (j + 1)
                          }
                          disabled={hidden || s.won}
                          onClick={() => clickPlace(p)}
                        >
                          {card(c, hidden)}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div
                className={"solitaire-layout " + s.mode}
                aria-label={SOLITAIRE_MODES[s.mode] + " playing cards"}
              >
                {s.layout.map((c, i) => {
                  if (!c) return null;
                  const pos = layoutPosition(i),
                    open = exposed(s, i),
                    mark =
                      pair === i ||
                      (hint?.type === "remove" && hint.indices.includes(i));
                  return (
                    <button
                      key={i}
                      className={"solitaire-card" + (mark ? " is-marked" : "")}
                      style={{
                        left: `calc((var(--layout-x) + ${pos.x}) * var(--layout-step))`,
                        top: `calc(${pos.y} * var(--layout-row))`,
                        zIndex: pos.y + 1,
                      }}
                      disabled={!open || s.won}
                      aria-label={
                        (s.mode === "tripeaks" && !open
                          ? "Face-down card"
                          : cardLabel(c)) + (open ? " · exposed" : " · covered")
                      }
                      onClick={() => remove(i)}
                    >
                      {card(c, s.mode === "tripeaks" && !open)}
                    </button>
                  );
                })}
              </div>
              <div className="solitaire-stock-row">
                <button
                  className={
                    "solitaire-card solitaire-slot" +
                    (hint?.type === "draw" ? " is-marked" : "")
                  }
                  disabled={!moveSolitaire(s, { type: "draw" })}
                  onClick={() => act({ type: "draw" })}
                  aria-label={
                    s.stock.length
                      ? "Draw from stock"
                      : "Redeal remaining waste"
                  }
                >
                  {s.stock.length ? (
                    card(undefined, true)
                  ) : (
                    <span>{s.mode === "pyramid" ? "Redeal" : "Empty"}</span>
                  )}
                  <small>{s.stock.length} stock</small>
                </button>
                <button
                  className={
                    "solitaire-card solitaire-slot" +
                    (pair === -1 ||
                    (hint?.type === "remove" && hint.indices.includes(-1))
                      ? " is-marked"
                      : "")
                  }
                  disabled={s.mode === "tripeaks" || !s.waste.length || s.won}
                  onClick={() => remove(-1)}
                  aria-label={
                    "Waste " +
                    (s.waste.length ? cardLabel(s.waste.at(-1)!) : "empty")
                  }
                >
                  {s.waste.length ? card(s.waste.at(-1)) : <span>Waste</span>}
                </button>
                {s.mode === "pyramid" && (
                  <span>{2 - s.redeals} redeals left</span>
                )}
              </div>
            </>
          )}
          <footer className="solitaire-actions">
            <button
              className="btn-gold"
              disabled={!save?.history.length}
              onClick={undo}
            >
              Undo
            </button>
            <button
              className="btn-ghost-gold"
              disabled={s.won}
              onClick={showHint}
            >
              Hint
            </button>
            <button
              className="btn-ghost-gold"
              onClick={() => request("replay")}
            >
              Replay deal
            </button>
            <button className="btn-ghost-gold" onClick={() => request("new")}>
              New deal / mode
            </button>
          </footer>
          <p className="solitaire-notice" role="status">
            {notice ||
              (s.won
                ? "Deal complete."
                : s.mode === "pyramid"
                  ? "Clear exposed pairs totaling 13. Kings clear alone."
                  : s.mode === "tripeaks"
                    ? "Tap an exposed card one rank above or below the waste."
                    : "Tap a face-up card, then its destination. Tap the selected card again to cancel.")}
          </p>
          <p className="solitaire-save-note">
            Your current deal is saved on this device. Hints suggest legal
            moves, not a guaranteed solution.
          </p>
        </main>
      )}
      {panel === "setup" && (
        <GamePanel
          title="Choose your Solitaire game"
          closeLabel={s ? "Back to game" : "Close setup"}
          close={() => setPanel(null)}
        >
          <div className="solitaire-setup">
            <p>
              One 52-card deck. Four ways to unwind. Sign in before dealing to
              earn one poker-deck reward crate per five verified wins.
            </p>
            <label>
              Game
              <select
                aria-label="Solitaire game"
                value={mode}
                onChange={(e) => setMode(e.target.value as SolitaireMode)}
              >
                {Object.entries(SOLITAIRE_MODES).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {mode === "klondike" && (
              <label>
                Stock draw
                <select
                  aria-label="Klondike stock draw"
                  value={draw}
                  onChange={(e) => setDraw(Number(e.target.value) as 1 | 3)}
                >
                  <option value={1}>Draw 1</option>
                  <option value={3}>Draw 3</option>
                </select>
              </label>
            )}
            <label>
              Card deck
              <select
                aria-label="Solitaire card deck"
                value={deck.id}
                onChange={(e) => setDeckId(e.target.value)}
              >
                <option value={RUMMY_DECK.id}>
                  Clubhouse Heritage · included
                </option>
                {ownedDecks.map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Your owned shared poker decks are available here.{" "}
              <Link to="/store" search={{ category: "decks", game: "rummy" }}>
                Collect more decks in the Store
              </Link>
              .
            </p>
            {rewardError && <p role="alert">{rewardError}</p>}
            <div className="solitaire-deck-preview">
              {card("KS")}
              {card(undefined, true)}
            </div>
            <button
              className="btn-gold"
              disabled={busy}
              onClick={() => void start()}
            >
              Deal {SOLITAIRE_MODES[mode]}
            </button>
            <button
              className="btn-ghost-gold"
              onClick={() => setPanel("rules")}
            >
              Read the rules
            </button>
            {s && (
              <button onClick={() => setPanel(null)}>Resume saved game</button>
            )}
            {!s && <Link to="/my-games">Back to My games</Link>}
          </div>
        </GamePanel>
      )}
      {panel === "confirm" && (
        <GamePanel
          title={
            pending === "replay"
              ? "Replay the same deal?"
              : pending === "leave"
                ? "End this game?"
                : "Choose a new deal?"
          }
          close={() => setPanel(null)}
        >
          <p>
            {pending === "replay"
              ? "Reset this deal to its starting cards."
              : pending === "leave"
                ? "Clear the saved deal and return to the game menu."
                : "Return to setup to choose a mode and deal. The current deal is replaced when you press Deal."}
          </p>
          <button className="btn-gold" onClick={confirm}>
            Continue
          </button>
          <button className="btn-ghost-gold" onClick={() => setPanel(null)}>
            Keep playing
          </button>
        </GamePanel>
      )}
      {panel === "crates" && (
        <GamePanel
          title="Solitaire poker-deck reward crates"
          close={() => setPanel(s ? null : "setup")}
        >
          <Suspense fallback={<p>Loading crates…</p>}>
            <SolitaireCrates />
          </Suspense>
        </GamePanel>
      )}
      {panel === "rules" && (
        <GamePanel
          title="Solitaire rules"
          close={() => setPanel(s ? null : "setup")}
        >
          <div className="solitaire-rules">
            <h3>Klondike · Draw 1 or Draw 3</h3>
            <p>
              Build four suit foundations from Ace to King. Build tableau piles
              downward in alternating red and black suits. Move a valid face-up
              sequence together. Only a King or a sequence starting with a King
              fills an empty column. Exposed face-down cards turn over
              automatically. Draw from the stock and use only the top waste
              card. Draw 3 deals up to three cards together. Recycle the waste
              when the stock empties. Redeals are unlimited.
            </p>
            <h3>FreeCell</h3>
            <p>
              All 52 cards begin face up in eight columns. Build foundations up
              by suit from Ace to King and columns down in alternating colors.
              Each of four free cells holds one card. Any card or movable
              sequence can fill an empty column. A sequence move must be
              possible using the available free cells and empty columns. The
              limit is (empty cells + 1) × 2 for each available empty column,
              excluding an empty destination.
            </p>
            <h3>Pyramid</h3>
            <p>
              Remove exposed pairs totaling 13. Aces count 1, Jacks 11, Queens
              12 and Kings 13. Kings clear alone. A card is exposed only when
              both cards directly covering it are gone. Pair two exposed pyramid
              cards or an exposed card with the top waste card. Draw one stock
              card at a time, with up to two redeals of the remaining waste.
              Clear all 28 pyramid cards to win. Stock and waste cards do not
              need to be cleared.
            </p>
            <h3>TriPeaks</h3>
            <p>
              Remove an exposed tableau card one rank above or below the top
              waste card, regardless of suit. Ace connects to both 2 and King.
              Cards covered by others stay face down until exposed. Draw one
              stock card when you cannot continue. There are no stock redeals.
              Clear all 28 tableau cards to win.
            </p>
            <h3>Controls, saving and deals</h3>
            <p>
              Tap or click a card to select it, then tap its destination. No
              dragging is required. A highlighted card marks a selection or
              hint. Undo reverses the last move, including a stock draw. Replay
              resets the same shuffled deal. New deal shuffles again. Each
              verified deal counts once toward rewards. Replaying an already
              rewarded deal does not award another win. Some deals cannot be
              solved. The active game and up to 250 undo steps are saved in this
              browser for your account. Cosmetic deck choices do not change the
              rules.
            </p>
          </div>
        </GamePanel>
      )}
    </div>
  );
}
