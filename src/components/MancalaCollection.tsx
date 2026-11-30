import { useState } from "react";
import { useClubhouse } from "@/lib/clubhouse";
import {
  CLASSIC_MANCALA,
  CLASSIC_MANCALA_BOARD,
  MANCALA_COLLECTIBLES,
} from "@/lib/mancala-designs";
import { MancalaBoardArtwork } from "./MancalaBoardArtwork";
import { MancalaPiece } from "./MancalaArtwork";
import { StorePurchaseControls } from "./StorePurchaseControls";
import { equipStoreItem } from "@/lib/store";
import { notifyEconomy } from "@/lib/economy-api";
import "@/styles/mancala.css";
export function MancalaCollection() {
  const { user, wallet, applyWallet } = useClubhouse(),
    [filter, setFilter] = useState("All"),
    [page, setPage] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const designs = [
    CLASSIC_MANCALA_BOARD,
    CLASSIC_MANCALA,
    ...MANCALA_COLLECTIBLES,
  ].filter((d) =>
    filter === "All" || filter === "Owned"
      ? filter === "All" || !d.price || wallet?.owned.includes(d.id)
      : d.kind === filter,
  );
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(designs.length / 6) - 1),
  );
  const equipped = (slot: string) =>
    wallet?.equipped[slot] ??
    (slot === "mancala_board" ? CLASSIC_MANCALA_BOARD.id : CLASSIC_MANCALA.id);
  async function equip(id: string, slot: string) {
    if (!user || busy) return;
    setBusy(true);
    try {
      const r = await equipStoreItem(slot, id, user.id);
      applyWallet(user.id, r.wallet);
      notifyEconomy();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="mancala-collection">
      <p>
        Collect 15 decorated boards, 15 faceted gemstone sets and 15 glass
        marble sets with earned CH Cash or matching fragments from reward
        crates. Each set changes all pieces on your view of the table. Carved
        Walnut and River Glass are included.
      </p>
      <div
        className="mancala-filter"
        role="group"
        aria-label="Mancala collection filter"
      >
        {["All", "board", "gem", "marble", "Owned"].map((f) => (
          <button
            className="btn-ghost-gold"
            key={f}
            aria-pressed={filter === f}
            onClick={() => {
              setFilter(f);
              setPage(0);
            }}
          >
            {f === "board"
              ? "Boards"
              : f === "gem"
                ? "Gems"
                : f === "marble"
                  ? "Marbles"
                  : f}
          </button>
        ))}
      </div>
      <div className="mancala-collection-grid">
        {designs.slice(current * 6, current * 6 + 6).map((d) => (
          <article key={d.id}>
            <div className="mancala-piece-preview">
              {d.kind === "board" ? (
                <MancalaBoardArtwork design={d} />
              ) : (
                <>
                  <MancalaPiece design={d} size={64} />
                  <MancalaPiece design={d} size={40} />
                  <MancalaPiece design={d} size={28} />
                </>
              )}
            </div>
            <h3>{d.name}</h3>
            {d.price ? (
              <StorePurchaseControls
                itemId={d.id}
                userId={user?.id ?? null}
                wallet={wallet}
              />
            ) : (
              <p>Included</p>
            )}
            {user && (!d.price || wallet?.owned.includes(d.id)) && (
              <button
                className="btn-gold"
                disabled={busy || equipped(d.slot) === d.id}
                onClick={() => void equip(d.id, d.slot)}
              >
                {equipped(d.slot) === d.id
                  ? "Equipped"
                  : d.kind === "board"
                    ? "Equip board"
                    : "Equip set"}
              </button>
            )}
          </article>
        ))}
      </div>
      <div className="mancala-filter">
        <button disabled={!current} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        <span>
          {current + 1} / {Math.max(1, Math.ceil(designs.length / 6))}
        </span>
        <button
          disabled={(current + 1) * 6 >= designs.length}
          onClick={() => setPage(current + 1)}
        >
          Next
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
