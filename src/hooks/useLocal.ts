import { useCallback, useState } from 'react';

/** localStorage-backed state that never throws (private mode, blocked storage). */
export function useLocal<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : initial; } catch { return initial; }
  });
  const set = useCallback((next: T | ((p: T) => T)) => {
    setV(prev => {
      const val = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
      try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
      return val;
    });
  }, [key]);
  return [v, set] as const;
}

export function visitorId(): string {
  try {
    let id = localStorage.getItem('monroe_visitor');
    if (!id) { id = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('monroe_visitor', id); }
    return id;
  } catch { return 'v_anon'; }
}
