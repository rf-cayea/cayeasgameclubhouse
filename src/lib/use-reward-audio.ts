import {useEffect,useRef,useState} from 'react';
import {EXPERIENCE_EVENT,getExperience} from './experience';
/** Original foley: paper foil, wooden latch, tiny metal impacts and soft celesta. */
export function useRewardAudio(kind:'crate'|'booster'){
 const key=`clubhouse-${kind}-muted`,context=useRef<AudioContext|null>(null),[muted,setMuted]=useState(()=>{try{return localStorage.getItem(key)==='true';}catch{return false;}}),quiet=useRef(muted);quiet.current=muted;
 const stop=()=>{const c=context.current;context.current=null;if(c&&c.state!=='closed')void c.close().catch(()=>{});};
 useEffect(()=>{const change=()=>{if(!getExperience().effects||getExperience().volume===0)stop();};window.addEventListener(EXPERIENCE_EVENT,change);return()=>{window.removeEventListener(EXPERIENCE_EVENT,change);stop();};},[]);
 function play(reveal=false,stars=1){if(quiet.current||!getExperience().effects||getExperience().volume===0||document.hidden)return;try{const c=context.current??(context.current=new AudioContext());void c.resume();const master=c.createGain();master.gain.value=getExperience().volume*.65;master.connect(c.destination);const now=c.currentTime;
 const tone=(hz:number,time:number,duration:number,volume:number)=>{const o=c.createOscillator(),g=c.createGain(),t=now+time;o.type='sine';o.frequency.setValueAtTime(hz,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g).connect(master);o.start(t);o.stop(t+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};};
 const noise=(start:number,duration:number,hz:number,volume:number)=>{const b=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,1.7);const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=hz;f.Q.value=.8;g.gain.value=volume;s.connect(f).connect(g).connect(master);s.start(now+start);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();};};
 if(reveal){[523.25,659.25,783.99,1046.5].slice(0,stars>=3?4:3).forEach((hz,i)=>{tone(hz,i*.13,1,.065);tone(hz*2,i*.13,.55,.012);});if(stars===4)[1318.5,1568,2093].forEach((hz,i)=>tone(hz,.5+i*.12,1.1,.035));}
 else if(kind==='booster'){noise(0,.19,2600,.18);noise(.22,.38,3400,.23);noise(.58,.2,1900,.12);tone(330,.62,.4,.018);}
 else{[0,.16,.34].forEach((t,i)=>{noise(t,.07,500+i*150,.2);tone(140+i*45,t,.09,.065);});noise(.48,.5,280,.08);[1480,2200,1800].forEach((hz,i)=>tone(hz,.76+i*.07,.18,.025));}
 setTimeout(()=>master.disconnect(),2500);
 }catch{/* Rewards remain usable without audio support. */}}
 function toggle(){setMuted(value=>{const next=!value;quiet.current=next;try{localStorage.setItem(key,String(next));}catch{}if(next)stop();return next;});}
 return{muted,toggle,play,stop};
}
