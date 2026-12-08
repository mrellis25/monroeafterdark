import { useEffect, useRef } from 'react';

/** Background glow that follows the pointer (or finger) and drifts with scroll. Colours come from the active theme tokens. */
export function Aura() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.style.opacity = '0'; return; }
    let tx = innerWidth * 0.7, ty = innerHeight * 0.3, x = tx, y = ty, raf = 0, active = true;
    const move = (e: PointerEvent) => { tx = e.clientX; ty = e.clientY; };
    const tick = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      el.style.setProperty('--mx', `${x}px`); el.style.setProperty('--my', `${y}px`);
      el.style.setProperty('--px', `${((x / innerWidth) - 0.5).toFixed(3)}`);
      el.style.setProperty('--py', `${((y / innerHeight) - 0.5).toFixed(3)}`);
      if (active) raf = requestAnimationFrame(tick);
    };
    const vis = () => { active = !document.hidden; if (active) raf = requestAnimationFrame(tick); };
    addEventListener('pointermove', move, { passive: true }); document.addEventListener('visibilitychange', vis);
    raf = requestAnimationFrame(tick);
    return () => { active = false; cancelAnimationFrame(raf); removeEventListener('pointermove', move); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return <div ref={ref} className="aura" aria-hidden="true" />;
}
