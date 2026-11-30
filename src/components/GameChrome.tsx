import {leaderboardGameForPath} from '@/lib/leaderboards';
import {rulebookForGamePath,rulebookPath} from '@/lib/rulebooks';
import {GameShare} from './GameShare';
import {GameFeedback} from './GameFeedback';
import {GameEmotes} from './GameEmotes';
import type {GameEmoteOptions} from '@/lib/game-emotes';
import { ExperienceButton } from './ClubhouseExperience';
import '@/styles/compact-game-menus.css';
import {GameMusic} from './GameMusic';
import { ClubhouseLogo } from "./ClubhouseLogo";
import { Link } from '@tanstack/react-router';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function GameHeader({ title, children, music=true, emotes, shareRoomCode }: { title: string; children: ReactNode; music?:boolean; emotes?:GameEmoteOptions;shareRoomCode?:string }) {
  const [open,setOpen]=useState(false);
  const rulebook = rulebookForGamePath(location.pathname);
  const leaderboard = leaderboardGameForPath(location.pathname);
  return <><GameScrollHint/><GameFeedback/><div className="game-play-header compact-game-header" data-compact-menu="true"><Link to="/" aria-label="Back to the Clubhouse">← <ClubhouseLogo decorative/><span>Clubhouse</span></Link><h1>{title}</h1><div><GameShare path={location.pathname} roomCode={shareRoomCode}/><ExperienceButton/>{emotes&&<GameEmotes {...emotes}/>}{music&&<GameMusic/>}<button className="compact-menu-trigger" aria-label={`${title} menu`} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span aria-hidden="true">☰</span> Menu</button></div></div>
    {open&&<GamePanel title={`${title} menu`} close={()=>setOpen(false)} closeLabel="Back to game"><p className="compact-menu-intro">Your table, collection and game options.</p><nav className="compact-menu-actions" aria-label={`${title} options`} onClick={event=>{if((event.target as HTMLElement).closest('button,a'))setOpen(false);}}>{rulebook && <a href={rulebookPath(rulebook.slug)} download>Download rulebook PDF</a>}{children}<Link to="/rewards" hash="daily-play">Daily game bonus &amp; quests</Link>{leaderboard && <Link to="/leaderboards" search={{game:leaderboard}}>Multiplayer leaderboard</Link>}<Link to="/support">Contact support</Link><Link to="/terms">Terms of Use</Link><Link to="/privacy">Privacy Policy</Link><Link to="/terms" hash="safety">Community Standards</Link><Link to="/terms" hash="responsible-play">Responsible play &amp; support</Link></nav></GamePanel>}
  </>;
}
export function GamePanel({ title, close, children, closeLabel = 'Back to game', className }: { title: string; close: () => void; children: ReactNode; closeLabel?: string; className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null), content=useRef<HTMLDivElement>(null), id = useId();
  const [more,setMore]=useState(false);
  useEffect(() => {
    const element = dialog.current, opener = document.activeElement;
    element?.showModal();
    const measure=()=>{const e=content.current;if(e)setMore(e.scrollHeight-e.clientHeight-e.scrollTop>24);};
    const observer=new ResizeObserver(measure);if(content.current){observer.observe(content.current);for(const child of content.current.children)observer.observe(child);}measure();
    return () => { observer.disconnect();element?.close(); if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className={className ? 'game-panel ' + className : 'game-panel'} aria-labelledby={id} onCancel={event => { event.preventDefault(); close(); }}><header><h2 id={id}>{title}</h2><button className="btn-ghost-gold" onClick={close} autoFocus>{closeLabel}</button></header><div className="game-panel-content" ref={content} onScroll={()=>{const e=content.current;if(e)setMore(e.scrollHeight-e.clientHeight-e.scrollTop>24);}}>{children}</div>{more&&<button className="app-window-more" onClick={()=>content.current?.scrollBy({top:180,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>Scroll down for more ↓</button>}</dialog>;
}

function GameScrollHint(){const [target,setTarget]=useState<HTMLElement|null>(null);useEffect(()=>{const measure=()=>{const setup=document.querySelector<HTMLElement>('.clubhouse-setup');if(!setup){setTarget(null);return;}let e:HTMLElement|null=setup;while(e&&e!==document.body){if(e.scrollHeight-e.clientHeight-e.scrollTop>25&&e.clientHeight>0&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)){setTarget(e);return;}e=e.parentElement;}setTarget(null);};const timer=setInterval(measure,600);window.addEventListener('resize',measure);document.addEventListener('scroll',measure,true);measure();return()=>{clearInterval(timer);window.removeEventListener('resize',measure);document.removeEventListener('scroll',measure,true);};},[]);return target?<button className="game-scroll-hint" onClick={()=>target.scrollBy({top:180,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>More game options below ↓</button>:null;}
