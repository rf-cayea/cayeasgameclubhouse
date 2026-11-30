import { useEffect, useRef, useState } from 'react';
import { CardArtwork } from './CardArtwork';
import { SHARED_DECKS } from '@/lib/playing-decks';

export function FreeToPlayDemo({ store = false }: { store?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'commercial' | 'cosmetic' | null>(null);
  const [elapsed, setElapsed] = useState(0), [paused, setPaused] = useState(false), [look, setLook] = useState('scifi');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (mode) dialog.current?.showModal();
    else dialog.current?.close();
  }, [mode]);
  useEffect(() => {
    if (mode !== 'commercial' || paused || elapsed >= 6) return;
    const timer = window.setInterval(() => setElapsed(x => Math.min(6, x + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [mode, paused, elapsed]);
  function open(value: 'commercial' | 'cosmetic') { setElapsed(0); setPaused(false); setNotice(''); setMode(value); }
  const deck = SHARED_DECKS.find(d => d.motif === look) ?? SHARED_DECKS[0];
  return <section className={store ? 'prototype-shop' : 'free-play-panel'} aria-labelledby={store ? 'cosmetics-preview' : 'free-play-title'}>
    <div><p className="gaming-eyebrow">{store ? 'EARN YOUR STYLE.' : 'MORE PLAY. ZERO ENTRY FEE.'}</p><h2 id={store ? 'cosmetics-preview' : 'free-play-title'}>{store ? 'A little extra personality.' : 'Free to play. Room to make it yours.'}</h2><p>{store ? 'Preview your next look. Unlock shared artwork with earned game points or CH Cash in the store below.' : 'Short commercials support free play. Collect cosmetics with earned game points and CH Cash. No real money is used.'}</p></div>
    <div className="prototype-actions"><button className="secondary-button" onClick={() => open('commercial')}>▷ Preview commercial</button><button className="neon-button" onClick={() => open('cosmetic')}>Try cosmetic styles ✦</button></div>
    <dialog ref={dialog} className="prototype-dialog" aria-labelledby="prototype-dialog-title" onCancel={() => setMode(null)} onClose={() => setMode(null)} onClick={e => { if (e.target === e.currentTarget) { const b = e.currentTarget.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) setMode(null); } }}>
      <button className="dialog-close" onClick={() => setMode(null)} aria-label="Close preview">✕</button>
      {mode === 'commercial' ? <><p className="gaming-eyebrow">COMMERCIAL CONCEPT · 6 SECONDS</p><div className="commercial-stage"><img src={elapsed < 4 ? '/branding/card-guru-color.webp' : '/branding/cayea-digital.webp'} alt={elapsed < 4 ? 'Card Guru III Games' : 'Cayea Digital'}/><h2 id="prototype-dialog-title">{elapsed >= 6 ? 'Back to the good stuff.' : elapsed < 4 ? 'A whole world of play.' : 'Play with personality.'}</h2><p>{elapsed >= 6 ? 'Commercial preview complete.' : 'Cayea’s Game Clubhouse · Always free to enter'}</p></div><progress max={6} value={elapsed} aria-label="Commercial preview progress"/><div className="commercial-controls"><span role="status">{elapsed} / 6 seconds</span>{elapsed < 6 && <button className="secondary-button" onClick={() => setPaused(!paused)}>{paused ? 'Resume' : 'Pause'}</button>}<button className="neon-button" onClick={() => setMode(null)}>{elapsed >= 6 ? 'Continue playing →' : 'Skip preview'}</button></div><p className="prototype-note">House-ad simulation. No ad network, tracking or reward payout is connected.</p></> : <><p className="gaming-eyebrow">STYLE PREVIEW · EARNED CURRENCY ONLY</p><h2 id="prototype-dialog-title">Find your signature look.</h2><div className={`cosmetic-table look-${look}`}><span className="preview-card"><CardArtwork card="KS" deck={deck}/></span><span className="preview-card"><CardArtwork card="QH" deck={deck}/></span><span className="preview-card"><CardArtwork back deck={deck}/></span></div><div className="cosmetic-swatches" role="group" aria-label="Cosmetic styles">{[['scifi','Stellar Dominion'],['fantasy','Realms of Legend'],['sultanate','Sultan’s Court']].map(([key,label]) => <button className="secondary-button" key={key} aria-pressed={look === key} onClick={() => { setLook(key); setNotice(''); }}>{label}</button>)}</div><p>All cosmetics use earned game points or CH Cash. Choose a look here, then find it in the earned-currency store. No real money is used.</p><button className="neon-button" onClick={() => { try { localStorage.setItem('clubhouse-cosmetic-wishlist', look); } catch {} setNotice('Saved to your preview wishlist on this device.'); }}>Save this look ♡</button>{notice && <p role="status">{notice}</p>}</>}
    </dialog>
  </section>;
}
