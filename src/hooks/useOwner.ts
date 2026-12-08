import { useCallback, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api.ts';

export function useOwner() {
  const [isOwner, setIsOwner] = useState<boolean>(() => !!getToken());

  // Verify any saved token so an expired session doesn't look signed-in.
  useEffect(() => {
    if (!getToken()) return;
    api.session().then(() => setIsOwner(true)).catch(() => { setToken(null); setIsOwner(false); });
  }, []);

  const login = useCallback(async (password: string) => {
    const { token } = await api.login(password);
    setToken(token); setIsOwner(true);
  }, []);
  const logout = useCallback(() => { setToken(null); setIsOwner(false); }, []);
  return { isOwner, login, logout };
}
