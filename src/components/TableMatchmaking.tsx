import { MANCALA_VARIANTS, type MancalaVariant } from "@/lib/mancala";
import { useEffect, useState } from "react";
import { useClubhouse } from "@/lib/clubhouse";
import { matchRequest } from "@/lib/matchmaking-api";
type Table = { code: string; mode: string; seats: number; occupied: number };
export function TableMatchmaking({
  game,
}: {
  game: "canasta" | "cribbage" | "billiards" | "mancala";
}) {
  const { user,wallet } = useClubhouse(),
    [rooms, setRooms] = useState<Table[]>([]),
    [mode, setMode] = useState(8),
    [seats, setSeats] = useState(game === "canasta" ? 4 : 3),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [variant, setVariant] = useState<MancalaVariant>("classic");
  const api = "/api/" + game + "/matchmaking";
  useEffect(() => {
    let stop = false,
      reading = false;
    async function refresh() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const r = await matchRequest<{ rooms: Table[] }>(api, user?.id ?? null);
        if (!stop) {
          setRooms(r.rooms);
          setError("");
        }
      } catch (e) {
        if (!stop) setError((e as Error).message);
      } finally {
        reading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [api, user?.id]);
  const visibleRooms = rooms.filter((r) =>
    game === "mancala"
      ? r.mode === MANCALA_VARIANTS[variant]
      : (game === "canasta" || game === "cribbage")
        ? r.seats === seats
        : r.mode === mode + "-Ball",
  );
  async function host() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await matchRequest<{ code: string }>(api, user?.id ?? null, {
        op: "create",
        mode,
        seats,
        variant,
      });
      location.assign("/games/" + game + "?room=" + r.code);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <section className="mm-board">
      <h2>
        {game === "canasta" ? "Canasta" : game === "mancala"
          ? "Mancala"
          : game === "cribbage"
            ? "Cribbage"
            : "Billiards"}{" "}
        open tables
      </h2>
      <p>
        Host a public table or join an open seat. Listings stay active while the
        host waits in the game.
      </p>
      {game === "mancala" ? (
        <label>
          Variation
          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value as MancalaVariant)}
          >
            {Object.entries(MANCALA_VARIANTS).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      ) : game === "billiards" ? (
        <label>
          Game mode{" "}
          <select value={mode} onChange={(e) => setMode(+e.target.value)}>
            {[8, 9, 10].map((n) => (
              <option key={n} value={n}>
                {n}-Ball
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label>
          Players{" "}
          <select value={seats} onChange={(e) => setSeats(+e.target.value)}>
            <option value={2}>Two</option>
            {game === "canasta" ? <option value={4}>Four · partnerships</option> : <option value={3}>Three</option>}
          </select>
        </label>
      )}
      {game === "canasta" && seats === 4 && !wallet?.owned.includes("canasta-partnerships") && <p>Four-player tables require Canasta Partnerships for every participant. <a href="/store?category=modes#canasta-partnerships">Unlock in the Store →</a></p>}
      <button className="btn-gold" disabled={busy || game === "canasta" && seats === 4 && !wallet?.owned.includes("canasta-partnerships")} onClick={() => void host()}>
        Host public table
      </button>
      <div className="mm-table-list">
        {visibleRooms.map((r) => (
          <article className="card-hub" key={r.code}>
            <h3>
              {r.mode} · {r.code}
            </h3>
            <p>
              {r.occupied} / {r.seats} seats filled
            </p>
            <a className="btn-gold" href={"/games/" + game + "?room=" + r.code}>
              Join table
            </a>
          </article>
        ))}
      </div>
      {!visibleRooms.length && (
        <p>No open tables yet. Host one to invite the next player.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
