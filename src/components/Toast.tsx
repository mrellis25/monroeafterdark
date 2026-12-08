import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';

type Notify = (msg: string, kind?: 'ok' | 'err') => void;
const Ctx = createContext<Notify>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ msg: string; kind: 'ok' | 'err'; id: number } | null>(null);
  const notify = useCallback<Notify>((msg, kind = 'ok') => {
    const id = Date.now(); setT({ msg, kind, id });
    window.setTimeout(() => setT(cur => (cur?.id === id ? null : cur)), kind === 'err' ? 6000 : 3200);
  }, []);
  return (
    <Ctx.Provider value={notify}>
      {children}
      {t && <div className={`toast ${t.kind === 'err' ? 'err' : ''}`} role="status" aria-live="polite">{t.msg}</div>}
    </Ctx.Provider>
  );
}
