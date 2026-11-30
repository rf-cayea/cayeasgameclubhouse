import { EXPERIENCE_EVENT, getExperience } from './experience';
import { useEffect, useRef, useSyncExternalStore } from 'react';

const sounds = {
  card: [260, 185], tile: [660, 350], checker: [340, 215], dice: [230, 370, 285, 180],
  fish: [340, 540, 735], gem: [523, 784], match: [440, 660, 880], win: [523, 659, 784, 1047], miss: [320, 220],
} as const;
export type GameCue = keyof typeof sounds;
const preference = 'clubhouse-table-effects';
let context: AudioContext | undefined;
const listeners = new Set<() => void>();

function enabled() {
  try { return getExperience().effects && getExperience().volume > 0 && localStorage.getItem(preference) !== 'off'; } catch { return true; }
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  window.addEventListener(EXPERIENCE_EVENT, listener);
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener); window.removeEventListener(EXPERIENCE_EVENT, listener); };
}

function unlock() {
  if (!enabled() || document.hidden || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state !== 'running') void context.resume().catch(() => {});
  } catch { /* Playing the game does not require audio. */ }
}

export function playGameCue(cue: GameCue) {
  if (!enabled() || document.hidden || context?.state !== 'running') return;
  const audio = context;
  const master = audio.createGain(), compressor = audio.createDynamicsCompressor();
  master.gain.value = getExperience().volume;
  compressor.threshold.value = -18; compressor.ratio.value = 3;
  master.connect(compressor).connect(audio.destination);
  setTimeout(() => { master.disconnect(); compressor.disconnect(); }, 1500);
  if (cue === 'fish') {
    const duration = .33, buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * duration), audio.sampleRate);
    const water = buffer.getChannelData(0);
    for (let i = 0; i < water.length; i++) water[i] = (Math.random() * 2 - 1) * (1 - i / water.length) ** 2;
    const splash = audio.createBufferSource(), filter = audio.createBiquadFilter(), volume = audio.createGain();
    const start = audio.currentTime;
    splash.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, start);
    filter.frequency.exponentialRampToValueAtTime(480, start + duration);
    volume.gain.value = .26;
    splash.connect(filter).connect(volume).connect(master);
    splash.start();
    splash.onended = () => { splash.disconnect(); filter.disconnect(); volume.disconnect(); };
  }
  if (['card','dice','checker','tile'].includes(cue)) {
    const impacts=cue==='dice'?[0,.06,.14,.23,.34]:cue==='card'?[0,.075]:[0];
    for(const [index,delay] of impacts.entries()){
      const duration=cue==='card'?.085:.04,buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*duration),audio.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,2.2);
      const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),envelope=audio.createGain(),start=audio.currentTime+delay;
      source.buffer=buffer;filter.type=cue==='card'?'highpass':'bandpass';filter.frequency.value=cue==='card'?2400:cue==='dice'?900+index*180:cue==='checker'?620:1400;filter.Q.value=cue==='card'?.4:1.2;
      envelope.gain.setValueAtTime(cue==='card'?.14:cue==='dice'?.12:.2,start);envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);source.connect(filter).connect(envelope).connect(master);source.start(start);source.onended=()=>{source.disconnect();filter.disconnect();envelope.disconnect();};
      if(cue!=='card'){const body=audio.createOscillator(),g=audio.createGain();body.type='sine';body.frequency.setValueAtTime(cue==='checker'?220:cue==='dice'?350+index*50:950,start);g.gain.setValueAtTime(.045,start);g.gain.exponentialRampToValueAtTime(.0001,start+.055);body.connect(g).connect(master);body.start(start);body.stop(start+.06);body.onended=()=>{body.disconnect();g.disconnect();};}
    }
    return;
  }
  const bright = cue === 'fish' || cue === 'gem' || cue === 'match' || cue === 'win';
  sounds[cue].forEach((frequency, index) => {
    const start = audio.currentTime + (cue === 'fish' ? .07 : 0) + index * (bright ? .065 : .027);
    const oscillator = audio.createOscillator(), volume = audio.createGain();
    oscillator.type = bright ? 'sine' : 'triangle';
    oscillator.frequency.setValueAtTime(frequency, start);
    if (!bright) oscillator.frequency.exponentialRampToValueAtTime(frequency * .55, start + .04);
    volume.gain.setValueAtTime(.001, start);
    volume.gain.exponentialRampToValueAtTime(bright ? .085 : .12, start + .008);
    volume.gain.exponentialRampToValueAtTime(.001, start + (bright ? .22 : .07));
    oscillator.connect(volume).connect(master);
    oscillator.start(start);
    oscillator.stop(start + .23);
    oscillator.onended = () => { oscillator.disconnect(); volume.disconnect(); };
  });
}

export function useGameCue(scope: string | undefined, event: string | number | undefined, cue?: GameCue) {
  const previous = useRef<{ scope?: string; event?: string | number }>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = { scope, event };
    if (before && scope === before.scope && event !== undefined && event !== before.event && cue) {window.dispatchEvent(new CustomEvent('clubhouse-game-feedback',{detail:cue}));playGameCue(cue);}
  }, [scope, event, cue]);
}

export function useGameEffects() {
  const active = useSyncExternalStore(subscribe, enabled, () => true);
  useEffect(() => {
    if (!active) return;
    document.addEventListener('pointerdown', unlock, { capture: true });
    document.addEventListener('keydown', unlock, { capture: true });
    return () => {
      document.removeEventListener('pointerdown', unlock, { capture: true });
      document.removeEventListener('keydown', unlock, { capture: true });
    };
  }, [active]);
  return { active, toggle: () => {
    try { localStorage.setItem(preference, active ? 'off' : 'on'); } catch { return; }
    listeners.forEach(listener => listener());
    if (!active) unlock();
  } };
}
