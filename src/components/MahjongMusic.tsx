import { useEffect, useRef, useState } from "react";
import { getExperience, EXPERIENCE_EVENT } from "@/lib/experience";
// Original pentatonic arrangements with synthesized plucked-string and flute timbres.
const tunes = [
  [
    0, 2, 4, 7, 9, 7, 4, 2, 0, 2, 4, 4, 2, 0, -3, 0, 4, 7, 9, 12, 9, 7, 4, 2, 4,
    2, 0, -3, 0, 2, 0, 0,
  ],
  [
    7, 9, 12, 9, 7, 4, 2, 4, 7, 4, 2, 0, 2, 4, 7, 7, 9, 12, 14, 12, 9, 7, 4, 7,
    4, 2, 0, 2, 4, 2, 0, 0,
  ],
];
export function MahjongMusic() {
  const [track, setTrack] = useState(0),
    [on, setOn] = useState(false),
    [error, setError] = useState("");
  const player = useRef<{
    ctx: AudioContext;
    gain: GainNode;
    timer: ReturnType<typeof setInterval>;
  } | null>(null);
  function stop() {
    const p = player.current;
    player.current = null;
    if (p) {
      clearInterval(p.timer);
      void p.ctx.close();
    }
    setOn(false);
  }
  useEffect(() => {
    const update = () => {
      const p = player.current;
      if (p)
        p.gain.gain.setTargetAtTime(
          getExperience().volume * 0.22,
          p.ctx.currentTime,
          0.1,
        );
    };
    window.addEventListener(EXPERIENCE_EVENT, update);
    return () => {
      window.removeEventListener(EXPERIENCE_EVENT, update);
      const p = player.current;
      if (p) {
        clearInterval(p.timer);
        void p.ctx.close();
      }
    };
  }, []);
  async function start() {
    stop();
    setError("");
    try {
      const ctx = new AudioContext(),
        gain = ctx.createGain();
      gain.gain.value = getExperience().volume * 0.22;
      gain.connect(ctx.destination);
      await ctx.resume();
      let index = 0,
        next = ctx.currentTime + 0.05;
      const beat = track ? 0.7 : 0.78;
      function note(
        semitone: number,
        time: number,
        duration: number,
        flute: boolean,
        volume: number,
      ) {
        const hz = 261.6256 * 2 ** (semitone / 12);
        for (let partial = 1; partial <= 3; partial++) {
          const osc = ctx.createOscillator(),
            env = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = hz * partial;
          osc.connect(env).connect(gain);
          env.gain.setValueAtTime(0, time);
          env.gain.linearRampToValueAtTime(
            volume / (partial * partial),
            time + (flute ? 0.12 : 0.012),
          );
          env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
          osc.start(time);
          osc.stop(time + duration + 0.02);
        }
      }
      const schedule = () => {
        while (next < ctx.currentTime + 1) {
          const phrase = Math.floor(index / 32) % 2,
            pitch = tunes[track][index % 32] + (phrase ? 12 : 0);
          note(pitch, next, beat * 1.8, track === 1, 0.65);
          if (index % 4 === 0) {
            note(
              [0, 7, -3, 4][Math.floor(index / 4) % 4] - 12,
              next,
              beat * 3.5,
              false,
              0.4,
            );
            note(7, next + beat * 0.45, beat * 2, false, 0.14);
          }
          next += beat * (index % 8 === 7 ? 2 : 1);
          index++;
        }
      };
      schedule();
      const timer = setInterval(schedule, 250);
      player.current = { ctx, gain, timer };
      setOn(true);
    } catch {
      setError("Audio could not start. Tap Music to try again.");
    }
  }
  return (
    <div className="mahjong-music">
      <button aria-pressed={on} onClick={() => (on ? stop() : void start())}>
        {on ? "Pause music" : "Music"}
      </button>
      <select
        aria-label="Mahjong music track"
        value={track}
        onChange={(e) => {
          stop();
          setTrack(+e.target.value);
        }}
      >
        <option value={0}>Jade Garden · plucked strings</option>
        <option value={1}>Lantern River · flute &amp; strings</option>
      </select>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
