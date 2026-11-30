import { useSyncExternalStore } from 'react';
export type Experience = { graphics:'hd'|'balanced'; motion:'auto'|'reduced'; volume:number; effects:boolean };
export const EXPERIENCE_EVENT='clubhouse-experience';
const KEY='clubhouse-experience-v1';
const defaults:Experience={graphics:'hd',motion:'auto',volume:.65,effects:true};
function read():Experience{try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return{graphics:s.graphics==='balanced'?'balanced':'hd',motion:s.motion==='reduced'?'reduced':'auto',volume:typeof s.volume==='number'?Math.max(0,Math.min(1,s.volume)):.65,effects:s.effects!==false};}catch{return{...defaults};}}
let settings=read();
export const getExperience=()=>settings;
export function setExperience(change:Partial<Experience>){settings={...settings,...change};try{localStorage.setItem(KEY,JSON.stringify(settings));if(change.effects!==undefined)localStorage.setItem('clubhouse-table-effects',change.effects?'on':'off');}catch{}window.dispatchEvent(new Event(EXPERIENCE_EVENT));}
function subscribe(fn:()=>void){const update=()=>fn(),storage=(e:StorageEvent)=>{if(e.key===KEY){settings=read();fn();}};window.addEventListener(EXPERIENCE_EVENT,update);window.addEventListener('storage',storage);return()=>{window.removeEventListener(EXPERIENCE_EVENT,update);window.removeEventListener('storage',storage);};}
export const useExperience=()=>useSyncExternalStore(subscribe,getExperience,()=>defaults);
export const artworkUrl=(path:string)=>typeof window!=='undefined'&&settings.graphics==='hd'&&path.endsWith('.webp')?`/media/hd${path}`:path;
