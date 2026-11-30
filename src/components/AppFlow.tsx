import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation } from '@tanstack/react-router';
export function AppWindow({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null), body = useRef<HTMLDivElement>(null), id = useId();
  const [more, setMore] = useState(false);
  useEffect(() => {
    const element = dialog.current, opener = document.activeElement, previous = document.body.style.overflow;
    element?.showModal(); document.body.style.overflow = 'hidden';
    const measure = () => { const el = body.current; if (el) setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 24); };
    const observer = new ResizeObserver(measure); if (body.current) { observer.observe(body.current); for (const child of body.current.children) observer.observe(child); }
    measure(); window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); element?.close(); document.body.style.overflow = previous; if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className="app-window" aria-labelledby={id} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === e.currentTarget) { const r=e.currentTarget.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close(); } }}><header><div><p>YOUR CLUBHOUSE</p><h2 id={id}>{title}</h2></div><button autoFocus onClick={close} aria-label={`Close ${title}`}>✕</button></header><div className="app-window-body" ref={body} onScroll={() => { const e=body.current; if(e)setMore(e.scrollHeight-e.clientHeight-e.scrollTop>24); }}>{children}</div>{more&&<button className="app-window-more" onClick={()=>body.current?.scrollBy({top:220,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>Scroll down for more ↓</button>}</dialog>;
}
export function AppTabs({ items, selected, select, label }: { items: { id:string; label:string }[]; selected:string; select:(id:string)=>void; label:string }) {
  return <div className="app-tabs" role="group" aria-label={label}>{items.map(item=><button key={item.id} aria-pressed={selected===item.id} onClick={()=>select(item.id)}>{item.label}</button>)}</div>;
}
export function PageScrollGuide() {
  const location = useLocation(), [more,setMore]=useState(false);
  useEffect(()=>{
    if(location.pathname.startsWith('/games/')){setMore(false);return;}
    const update=()=>setMore(document.documentElement.scrollHeight-window.innerHeight-window.scrollY>160&&!document.querySelector('dialog[open]'));
    const observer=new ResizeObserver(update);observer.observe(document.body);
    window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update); const timer=setInterval(update,1000);update();
    return()=>{observer.disconnect();clearInterval(timer);window.removeEventListener('scroll',update);window.removeEventListener('resize',update);};
  },[location.pathname]);
  return more?<button className="page-scroll-guide" onClick={()=>window.scrollBy({top:window.innerHeight*.65,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}>More below ↓</button>:null;
}
export function usePageSize(mobile = 2, desktop = 6) {
  const [size,setSize]=useState(()=>window.matchMedia('(max-width: 640px)').matches?mobile:desktop);
  useEffect(()=>{const media=window.matchMedia('(max-width: 640px)'),change=()=>setSize(media.matches?mobile:desktop);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[mobile,desktop]);return size;
}
export function AppIcon({name}:{name:string}){
 const paths:Record<string,string>={
 billiards:'M5 2h14v20H5ZM7 4h10v16H7ZM9 14a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 4v5M9 6h6',
 home:'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10',games:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
 login:'M5 5h14v16H5ZM8 3v4M16 3v4M5 10h14M8 14h3v3H8ZM15 14h1M15 17h1',daily:'M8 3h8v3H8ZM7 5H4v16h16V5h-3M8 13l3 3 6-7',
 crates:'m3 8 9-5 9 5v11l-9 3-9-3ZM3 8l9 4 9-4M12 12v10M8 5l9 4M10 12h4v4h-4Z',
 wallet:'M4 5h15v4H4a2 2 0 0 1 0-4ZM3 7v12h18V9H4M21 12h-6v4h6M17 14h1',poker:'M5 4h10v16H5ZM9 2h10v16M10 9l3 3-3 3-3-3Z',
 guide:'M12 5C9 2 5 3 3 4v16c3-2 6-2 9 0 3-2 6-2 9 0V4c-2-1-6-2-9 1Zm0 0v15M6 8h3M15 8h3M6 12h3M15 12h3',history:'M3 4v5h5M3 9a9 9 0 1 1 1 9M12 7v6l4 2',
 decks:'M5 3h11v17H5ZM9 1h11v17M10 8l3 4-3 4-3-4Z',tables:'M3 6h18v13H3ZM6 9h12v7H6ZM10 9v7M14 9v7',boosters:'M5 2h14v20H5ZM5 5h14M5 19h14M12 7l1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5-3 1.5.5-3.5L7 10.5l3.5-.5Z',
 fragments:'m12 2 4 4-4 4-4-4ZM6 9l4 4-4 4-4-4ZM18 9l4 4-4 4-4-4ZM12 14l4 4-4 4-4-4Z',dice:'M5 3h14l2 2v14l-2 2H5l-2-2V5ZM7 7h.1M17 7h.1M12 12h.1M7 17h.1M17 17h.1',
 dominoes:'M7 2h10v20H7ZM7 12h10M10 6h.1M14 8h.1M10 17h.1M14 16h.1M14 19h.1',backgammon:'M2 4h20v16H2ZM12 4v16M4 6l2 6 2-6M4 18l2-5 2 5M15 6l2 6 2-6M15 18l2-5 2 5',carrom:'M3 3h18v18H3ZM6 6h12v12H6ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 3l3 3M21 3l-3 3M3 21l3-3M21 21l-3-3',
 faith:'M12 3v18M3 12h18M6 6l12 12M6 18 18 6M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',modes:'m4 6 8-4 8 4v12l-8 4-8-4ZM4 6l8 4 8-4M12 10v12',frames:'M3 3h18v18H3ZM7 7h10v10H7ZM3 3l4 4M21 3l-4 4M3 21l4-4M21 21l-4-4',
 };
 return <svg className="app-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]||paths.games}/></svg>;
}
