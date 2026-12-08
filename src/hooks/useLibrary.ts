import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.ts';
import type { BookMeta, SiteConfig } from '../types.ts';
import { DEFAULT_CONFIG } from '../types.ts';

export function useLibrary(isOwner: boolean) {
  const [books, setBooks] = useState<BookMeta[]>([]);
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const d = isOwner ? await api.adminLibrary() : await api.library();
      setBooks(d.books); setConfig({ ...DEFAULT_CONFIG, ...d.config }); setError('');
    } catch (e: any) {
      if (isOwner) { try { const d = await api.library(); setBooks(d.books); setConfig({ ...DEFAULT_CONFIG, ...d.config }); setError(''); return; } catch { /* fall through */ } }
      setError(e?.message || 'Could not load the library.');
    } finally { setLoading(false); }
  }, [isOwner]);

  useEffect(() => { refresh(); }, [refresh]);
  return { books, config, loading, error, refresh };
}
