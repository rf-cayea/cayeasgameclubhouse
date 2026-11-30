import { GameShare } from "@/components/GameShare";
import { CribbageBoard as Board } from "@/components/CribbageBoard";
import { CRIB_CLASSIC, CRIB_SETS } from "@/lib/cribbage-designs";
import { economyRequest } from "@/lib/economy-api";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { GameHeader, GamePanel } from "@/components/GameChrome";
import { CardArtwork, RUMMY_DECK } from "@/components/CardArtwork";
import { useClubhouse } from "@/lib/clubhouse";
import {
  SHARED_DECKS,
  playingDeck,
  ownsPlayingDeck,
} from "@/lib/playing-decks";
import {
  deal,
  discard,
  peg,
  canPeg,
  botDiscard,
  showHand,
  handScore,
  value,
  type Cribbage,
} from "@/lib/cribbage";
import { matchRequest } from "@/lib/matchmaking-api";
import type { CribRoom } from "../../server/cribbage-rooms";
import "@/styles/cribbage.css";
export const Route = createFileRoute("/games/cribbage")({
  validateSearch: (s: Record<string, unknown>) => ({
    room:
      typeof s.room === "string" && /^[A-F0-9]{8}$/i.test(s.room)
        ? s.room.toUpperCase()
        : undefined,
  }),
  head: () => ({ meta: [{ title: "Clubhouse Cribbage" }] }),
  component: CribbagePage,
});
const colors = ["#ec655c", "#f4efe1", "#6fa6ff"];
function CribbagePage() {
  const { user, wallet, applyWallet, ready } = useClubhouse(),
    incoming = Route.useSearch().room;
  const navigate = Route.useNavigate();
  const [s, setS] = useState<Cribbage | null>(null),
    [room, setRoom] = useState<CribRoom | null>(null),
    [seats, setSeats] = useState(3),
    [op, setOp] = useState("Computer");
  const [selected, setSelected] = useState<string[]>([]),
    [code, setCode] = useState(incoming ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [rules, setRules] = useState(false),
    [boardDetail, setBoardDetail] = useState(false),
    [handoff, setHandoff] = useState(false);
  const [deckId, setDeckId] = useState(
    wallet?.equipped.spades_deck ?? RUMMY_DECK.id,
  );
  const design =
    CRIB_SETS.find(
      (d) =>
        d.id === wallet?.equipped.cribbage_set && wallet.owned.includes(d.id),
    ) ?? CRIB_CLASSIC;
  const deck = playingDeck(deckId) ?? RUMMY_DECK,
    epoch = useRef(0),
    pending = useRef(false),
    latest = useRef<CribRoom | null>(null);
  latest.current = room;
  const actor = room?.seat ?? (op === "Computer" ? 0 : (s?.turn ?? 0)),
    names = Array.from({ length: s?.seats ?? seats }, (_, i) =>
      room
        ? room.computer && i > 0
          ? "Computer " + i
          : i === room.seat
            ? "You"
            : "Player " + (i + 1)
        : op === "Computer"
          ? i
            ? "Computer " + i
            : "You"
          : "Player " + (i + 1),
    );
  function accept(v: CribRoom) {
    setRoom((p) => (p && p.code === v.code && p.revision > v.revision ? p : v));
    setS((p) =>
      latest.current && latest.current.revision > v.revision ? p : v.state,
    );
  }
  async function command(input: Record<string, unknown>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const generation = epoch.current;
    try {
      const v = await matchRequest<CribRoom>(
        "/api/cribbage",
        user?.id ?? null,
        { ...input, code: input.code ?? room?.code, revision: room?.revision },
      );
      if (generation === epoch.current) {
        accept(v);
        if (
          input.op === "discard" ||
          input.op === "create" ||
          input.op === "join"
        )
          setSelected([]);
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
    setOp("Online");
    void command({ op: "join", code: incoming });
  }, [incoming, ready, user?.id]);
  useEffect(() => {
    if (!room || room.state.phase === "finished") return;
    const generation=epoch.current;
    let stop = false,
      reading = false;
    const id = setInterval(async () => {
      if (reading || pending.current || document.hidden) return;
      reading = true;
      try {
        const current = latest.current!;
        if (current.waiting && current.seat === 0)
          await matchRequest("/api/cribbage", user?.id ?? null, {
            op: "heartbeat",
            code: current.code,
          });
        const v = await matchRequest<CribRoom>(
          "/api/cribbage?code=" + current.code,
          user?.id ?? null,
        );
        if (!stop&&generation===epoch.current) accept(v);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      } finally {
        reading = false;
      }
    }, 2000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [room?.code, room?.state.phase, user?.id]);
  useEffect(() => {
    if (!s || op !== "Computer") return;
    if (room) {
      const needed =
        s.phase === "discard"
          ? s.kept.some((h, i) => i > 0 && !h.length)
          : s.phase === "pegging" && s.turn > 0;
      if (!needed) return;
      const id = setTimeout(() => void command({ op: "tick" }), 700);
      return () => clearTimeout(id);
    }
    const seat =
      s.phase === "discard"
        ? s.kept.findIndex((h, i) => i > 0 && !h.length)
        : s.phase === "pegging" && s.turn > 0
          ? s.turn
          : -1;
    if (seat < 0) return;
    const id = setTimeout(
      () =>
        setS((current) => {
          if (!current) return current;
          if (current.phase === "discard")
            return discard(current, seat, botDiscard(current, seat));
          const legal = canPeg(current, seat);
          const card = legal.sort((a, b) => {
            const score = (c: string) => {
              const t = peg(current, c);
              return t.scores[seat] - current.scores[seat];
            };
            return score(b) - score(a);
          })[0];
          return peg(current, card);
        }),
      650,
    );
    return () => clearTimeout(id);
  }, [s, room, op]);
  const discardSeat =
    s?.phase === "discard"
      ? room
        ? room.seat
        : op === "Computer"
          ? 0
          : s.kept.findIndex((h) => !h.length)
      : actor;
  const hand = s?.hands[s.phase === "discard" ? discardSeat : actor] ?? [];
  const needs = s?.seats === 2 ? 2 : 1;
  function update(next: Cribbage) {
    if (
      op === "Pass & play" &&
      s?.phase === "pegging" &&
      next.phase === "pegging" &&
      next.turn !== s.turn
    )
      setHandoff(true);
    if (
      op === "Pass & play" &&
      s?.phase === "discard" &&
      next.phase === "discard"
    )
      setHandoff(true);
    setS(next);
    setSelected([]);
  }
  function drop() {
    if (!s) return;
    if (room) void command({ op: "discard", cards: selected });
    else update(discard(s, discardSeat, selected));
  }
  function playCard(card?: string) {
    if (!s) return;
    if (room) void command({ op: "peg", card });
    else update(peg(s, card));
  }
  async function end() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (room)
        await matchRequest("/api/cribbage", user?.id ?? null, {
          op: "leave",
          code: room.code,
        });
      epoch.current++;
      latest.current = null;
      setRoom(null);
      setS(null);
      setSelected([]);
      void navigate({ search: { room: undefined }, replace: true });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  const showSeat = s
    ? s.showIndex === s.seats
      ? s.dealer
      : (s.dealer + 1 + s.showIndex) % s.seats
    : 0;
  const showCards = s
    ? s.showIndex === s.seats
      ? s.crib
      : s.kept[showSeat]
    : [];
  const scored =
    s && s.phase === "show" && s.showIndex <= s.seats
      ? handScore(showCards, s.starter, s.showIndex === s.seats)
      : null;
  return (
    <div className="game-viewport crib-scene">
      <GameHeader emotes={{game:'cribbage',userId:user?.id??null ,roomCode:room?.computer?null:room?.code}}
        title="Clubhouse Cribbage"
        shareRoomCode={room?.waiting && !room.computer ? room.code : undefined}
      >
        <button onClick={() => setRules(true)}>Rules &amp; scoring</button>
        <Link to="/matchmaking" search={{ game: "cribbage" }}>
          Match Making
        </Link>
        {s && (
          <button disabled={busy} onClick={() => void end()}>
            Leave table
          </button>
        )}
      </GameHeader>
      {!s ? (
        <main className="crib-setup clubhouse-setup">
          <p className="crib-eyebrow">RED · WHITE · BLUE</p>
          <h2>Clubhouse Cribbage</h2>
          <Board s={deal(seats)} design={design} />
          <label>
            Players
            <select value={seats} onChange={(e) => setSeats(+e.target.value)}>
              <option value={2}>Two players</option>
              <option value={3}>Three players</option>
            </select>
          </label>
          <label>
            Play style
            <select value={op} onChange={(e) => setOp(e.target.value)}>
              <option>Computer</option>
              <option>Pass &amp; play</option>
              <option>Online</option>
            </select>
          </label>
          <label>
            Board and pegs
            <select
              aria-label="Cribbage board and pegs"
              value={design.id}
              onChange={async (e) => {
                if (!user) return;
                try {
                  const r = await economyRequest<{ wallet: typeof wallet }>(
                    {
                      operation: "equip",
                      slot: "cribbage_set",
                      itemId: e.target.value,
                    },
                    user.id,
                  );
                  if (r.wallet) applyWallet(user.id, r.wallet);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              <option value={CRIB_CLASSIC.id}>
                {CRIB_CLASSIC.name} · included
              </option>
              {CRIB_SETS.filter((d) => wallet?.owned.includes(d.id)).map(
                (d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ),
              )}
            </select>
          </label>
          <p>
            Unlock 20 matching board and peg sets in Cribbage reward crates.
          </p>
          <label>
            Card deck
            <select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              <option value={RUMMY_DECK.id}>{RUMMY_DECK.name}</option>
              {SHARED_DECKS.filter(
                (d) =>
                  d.id !== RUMMY_DECK.id &&
                  ownsPlayingDeck(wallet?.owned ?? [], d.id),
              ).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <p>Standard 52-card deck · jokers removed · first to 121</p>
          <button
            className="btn-gold"
            disabled={busy}
            onClick={() =>
              op === "Online" || op === "Computer"
                ? void command({
                    op: "create",
                    seats,
                    computer: op === "Computer",
                  })
                : setS(deal(seats))
            }
          >
            {op === "Online" ? "Create private table" : "Deal the cards"}
          </button>
          {op === "Online" && (
            <div>
              <input
                aria-label="Cribbage room code"
                value={code}
                maxLength={8}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
              <button
                disabled={busy}
                onClick={() => void command({ op: "join", code })}
              >
                Join table
              </button>
            </div>
          )}
          <Link to="/matchmaking" search={{ game: "cribbage" }}>
            Find an open table
          </Link>
          {error && <p role="alert">{error}</p>}
        </main>
      ) : (
        <main className="crib-play">
          <div className="crib-scores">
            {s.scores.map((points, i) => (
              <div key={i} style={{ borderColor: design.tracks[i] }}>
                <strong>{names[i]}</strong>
                <b>
                  {points}
                  <small> / 121</small>
                </b>
                <span>
                  {s.dealer === i
                    ? "Dealer · owns the crib"
                    : s.turn === i && s.phase === "pegging"
                      ? "To play"
                      : ["Red", "White", "Blue"][i] + " track"}
                </span>
              </div>
            ))}
          </div>
          <Board s={s} design={design} />
          <div className="crib-track-legend" aria-label="Board tracks">
            {names.map((name, i) => <span key={i}><i aria-hidden="true" style={{ background: design.tracks[i] }} />{name} · {s.scores[i]}</span>)}
          </div>
          <p className="crib-board-guide"><span>15 holes per row · first to 121</span><button className="btn-ghost-gold" onClick={() => setBoardDetail(true)}>Enlarge board</button></p>
          {!room?.waiting && (
            <button
              className="btn-ghost-gold"
              disabled={busy}
              onClick={() => void end()}
            >
              Leave table
            </button>
          )}
          {room?.waiting ? (
            <section className="crib-center">
              <h2>Room {room.code}</h2>
              <p>
                {room.count} / {s.seats} players. Share this code or invite
                players through Match Making. The deal opens when every seat is
                filled.
              </p>
              <div className="multiplayer-room-code">
                <GameShare
                  path="/games/cribbage"
                  roomCode={room.code}
                  label="Share table invitation"
                />
                <button
                  className="btn-ghost-gold"
                  disabled={busy}
                  onClick={() => void end()}
                >
                  Leave table
                </button>
              </div>
            </section>
          ) : (
            <>
              <section className="crib-center" aria-live="polite">
                <strong>
                  {s.phase === "finished"
                    ? s.message === "Game ended"
                      ? "Table ended"
                      : names[s.winner!] + " wins!"
                    : s.message}
                </strong>
                <div className="crib-starter">
                  <span>Starter</span>
                  <CardArtwork
                    card={s.starter === "?" ? undefined : s.starter}
                    back={s.phase === "discard"}
                    deck={deck}
                  />
                  <span>Crib · {names[s.dealer]}</span>
                  <CardArtwork back deck={deck} />
                </div>
                {s.phase === "pegging" && (
                  <>
                    <b className="crib-count">
                      Count {s.sequence.reduce((n, c) => n + value(c), 0)} / 31
                    </b>
                    <div className="crib-played">
                      {s.played.slice(-8).map((p, i) => (
                        <div key={i}>
                          <CardArtwork card={p.card} deck={deck} />
                          <small style={{ color: colors[p.seat] }}>
                            {names[p.seat]}
                          </small>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </section>
              {s.phase === "discard" && (
                <section className="crib-hand">
                  <h3>
                    {room || op === "Computer"
                      ? "Your hand"
                      : names[discardSeat] + "’s hand"}{" "}
                    ·{" "}
                    {s.kept[discardSeat]?.length
                      ? "Waiting for discards"
                      : "choose " + needs + " for the crib"}
                  </h3>
                  <div>
                    {!handoff &&
                      hand.map((c) => (
                        <button
                          key={c}
                          disabled={busy || !!s.kept[discardSeat]?.length}
                          aria-label={"Discard " + c}
                          aria-pressed={selected.includes(c)}
                          onClick={() =>
                            setSelected((v) =>
                              v.includes(c)
                                ? v.filter((x) => x !== c)
                                : v.length < needs
                                  ? [...v, c]
                                  : v,
                            )
                          }
                        >
                          <CardArtwork card={c} deck={deck} />
                        </button>
                      ))}
                  </div>
                  <button
                    className="btn-gold"
                    disabled={busy || selected.length !== needs}
                    onClick={drop}
                  >
                    Send to crib
                  </button>
                </section>
              )}
              {s.phase === "pegging" && (
                <section className="crib-hand">
                  <h3>{names[s.turn]} to play</h3>
                  <div>
                    {!handoff &&
                      hand.map((c) => (
                        <button
                          key={c}
                          aria-label={"Play " + c}
                          disabled={
                            busy ||
                            actor !== s.turn ||
                            !canPeg(s, actor).includes(c)
                          }
                          onClick={() => playCard(c)}
                        >
                          <CardArtwork card={c} deck={deck} />
                        </button>
                      ))}
                  </div>
                  {actor === s.turn && !canPeg(s, actor).length && (
                    <button
                      className="btn-gold"
                      disabled={busy}
                      onClick={() => playCard()}
                    >
                      Go
                    </button>
                  )}
                </section>
              )}
              {s.phase === "show" && scored && (
                <section className="crib-hand">
                  <h3>
                    {names[showSeat]} ·{" "}
                    {s.showIndex === s.seats ? "crib" : "hand"}
                  </h3>
                  <div>
                    {showCards.map((c) => (
                      <CardArtwork key={c} card={c} deck={deck} />
                    ))}
                  </div>
                  <p>
                    {scored.parts
                      .map((p) => p.name + " " + p.points)
                      .join(" · ") || "No scoring combinations"}{" "}
                    · Total {scored.total}
                  </p>
                  <button
                    className="btn-gold"
                    disabled={busy}
                    onClick={() =>
                      room ? void command({ op: "show" }) : setS(showHand(s))
                    }
                  >
                    Peg {scored.total} points
                  </button>
                </section>
              )}
              {s.phase === "show" && s.showIndex > s.seats && (
                <button
                  className="btn-gold"
                  disabled={busy}
                  onClick={() =>
                    room ? void command({ op: "deal" }) : setS(deal(s.seats, s))
                  }
                >
                  Next deal
                </button>
              )}
              {s.phase === "finished" && (
                <button
                  className="btn-gold"
                  onClick={() => {
                    setS(null);
                    setRoom(null);
                  }}
                >
                  Back to lobby
                </button>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </main>
      )}
      {boardDetail && s && (
        <GamePanel title="Cribbage board · enlarged" close={() => setBoardDetail(false)}>
          <p>Swipe or scroll to explore the enlarged board. The front peg marks your current score.</p>
          <div className="crib-board-detail" role="region" aria-label="Enlarged Cribbage board" tabIndex={0}>
            <Board s={s} design={design} />
          </div>
          <div className="crib-track-legend">{names.map((name, i) => <span key={i}><i aria-hidden="true" style={{ background: design.tracks[i] }} />{name} · {s.scores[i]} / 121</span>)}</div>
        </GamePanel>
      )}
      {handoff && s && (
        <GamePanel
          title="Pass the device"
          close={() => setHandoff(false)}
          closeLabel="Reveal my cards"
        >
          <p>
            Pass to {names[s.phase === "discard" ? discardSeat : s.turn]} before
            revealing the hand.
          </p>
        </GamePanel>
      )}
      {rules && (
        <GamePanel title="Cribbage rules" close={() => setRules(false)}>
          <p>
            Race to 121 using two leapfrogging pegs on your colored track. Three
            players use red, white and blue. With two players, the blue track
            rests. The standard 52-card deck has no jokers. Aces count 1, number
            cards their value, and J, Q, K count 10. Aces are low in runs.
          </p>
          <h3>The deal and crib</h3>
          <p>
            Two players receive six cards each and discard two. Three players
            receive five each and discard one, with one extra card dealt
            directly to the crib. Everyone keeps four cards. The crib belongs to
            the dealer. A random starter is revealed after all discards. A jack
            starter scores the dealer 2 immediately. The dealer rotates after
            each round.
          </p>
          <h3>Pegging</h3>
          <p>
            The player after the dealer leads. Play one card at a time without
            taking the running count over 31. Fifteen and exactly 31 score 2.
            Consecutive equal ranks score 2 for a pair, 6 for three and 12 for
            four. The longest ending run of three or more scores its length,
            even out of order. Flushes do not score during pegging.
          </p>
          <p>
            If no card fits, say Go. Play continues with anyone who can fit a
            card, including consecutive plays by one player. When nobody can
            play, the last player scores 1 and the count resets. A 31 earns its
            2 instead of last-card 1. The next player with cards leads. The
            final card also scores 1 unless it makes 31.
          </p>
          <h3>Counting hands</h3>
          <p>
            Count from the player after the dealer, then the dealer’s hand, then
            the crib. Each hand uses its four cards and the starter. Each
            distinct combination adding to 15 scores 2. Each pair scores 2.
            Count every longest run, including runs multiplied by duplicate
            ranks. Four matching suits in a hand score 4, or 5 with a matching
            starter. A crib flush requires all five. A jack in the hand matching
            the starter’s suit scores 1 for his nobs.
          </p>
          <p>
            Scores are counted automatically. First to 121 wins immediately,
            even partway through counting. Shared-device players pass the device
            between hands. Online cards stay private until counting. These
            tables play individual games with no optional muggins or skunk match
            multipliers.
          </p>
        </GamePanel>
      )}
    </div>
  );
}
