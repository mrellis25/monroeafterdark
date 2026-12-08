import { useCallback, useEffect, useRef, useState } from 'react';

/** Soft ambient pad (the original Tone.js "chamber music"), loaded only when the visitor presses play. */
export function useAmbient() {
  const [playing, setPlaying] = useState(false);
  const engine = useRef<{ bass: any; strings: any; Tone: any } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const on = useRef(false);

  const loop = useCallback(() => {
    if (!on.current || !engine.current) return;
    const notes = ['C2', 'Eb2', 'G2', 'Ab1'], strs = ['C4', 'Eb4', 'G3'];
    engine.current.bass.triggerAttackRelease(notes[Math.floor(Math.random() * notes.length)], '8n');
    engine.current.strings.triggerAttackRelease(strs[Math.floor(Math.random() * strs.length)], '4n');
    timer.current = window.setTimeout(loop, 4000 + Math.random() * 2000);
  }, []);

  const toggle = useCallback(async () => {
    if (on.current) {
      on.current = false; setPlaying(false); window.clearTimeout(timer.current);
      engine.current?.strings.releaseAll(); return;
    }
    if (!engine.current) {
      const Tone = await import('tone');
      await Tone.start();
      const reverb = new Tone.Reverb({ decay: 6, wet: 0.6 }).toDestination();
      const filter = new Tone.Filter(400, 'lowpass').connect(reverb);
      const bass = new Tone.MonoSynth({ oscillator: { type: 'sine' }, envelope: { attack: 2, release: 4 } }).connect(filter);
      bass.volume.value = -12;
      const strings = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sawtooth' }, envelope: { attack: 4, decay: 2, sustain: 0.5, release: 4 } }).connect(reverb);
      strings.volume.value = -20;
      engine.current = { bass, strings, Tone };
    }
    on.current = true; setPlaying(true); loop();
  }, [loop]);

  useEffect(() => () => { on.current = false; window.clearTimeout(timer.current); }, []);
  return { playing, toggle };
}
