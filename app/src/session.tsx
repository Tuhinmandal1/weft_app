import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, ApiError, Connection, initApiUrl, Me, setOnUnauthorized, setToken, User } from './api';
import { cache, secure } from './storage';

type Status = 'loading' | 'out' | 'in';
type Session = {
  status: Status; user: User | null; deviceName: string; welcome: boolean; clearWelcome: () => void;
  signIn: (r: { token: string; user: User; device: { name: string } }, isNew: boolean) => Promise<void>;
  signOut: () => Promise<void>; setUser: (u: User) => void; forget: () => Promise<void>;
  connections: Connection[]; loaded: boolean; offline: boolean; refresh: () => Promise<void>;
};
const Ctx = createContext<Session>(null as unknown as Session);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<User | null>(null);
  const [deviceName, setDeviceName] = useState('This phone');
  const [welcome, setWelcome] = useState(false);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [offline, setOffline] = useState(false);
  const alive = useRef(true);

  const wipe = useCallback(async () => {
    setToken(null);
    await secure.del('weft.token');
    await cache.del('weft.me');
    await cache.del('weft.connections');
    if (!alive.current) return;
    setUserState(null); setConnections([]); setLoaded(false); setOffline(false);
    setStatus('out');
  }, []);

  useEffect(() => {
    alive.current = true;
    setOnUnauthorized(() => { wipe(); });
    (async () => {
      await initApiUrl();
      const t = await secure.get('weft.token');
      if (!t) { if (alive.current) setStatus('out'); return; }
      setToken(t);
      const cached = await cache.get<Me>('weft.me');
      const cachedConns = await cache.get<Connection[]>('weft.connections');
      if (!alive.current) return;
      if (cached) { setUserState(cached.user); setDeviceName(cached.device.name); }
      if (cachedConns) { setConnections(cachedConns); setLoaded(true); }
      try {
        const me = await api.me();
        if (!alive.current) return;
        setUserState(me.user); setDeviceName(me.device.name);
        cache.set('weft.me', me);
        setStatus('in');
      } catch (e) {
        if (!alive.current) return;
        if (e instanceof ApiError && e.status === 401) return; // handler already signed out
        if (cached) { setOffline(true); setStatus('in'); } else setStatus('out');
      }
    })();
    return () => { alive.current = false; };
  }, [wipe]);

  const refresh = useCallback(async () => {
    try {
      const r = await api.connections();
      if (!alive.current) return;
      setConnections(r.connections); setLoaded(true); setOffline(false);
      cache.set('weft.connections', r.connections);
    } catch (e) {
      if (!alive.current) return;
      if (e instanceof ApiError && e.code === 'offline') setOffline(true);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (status !== 'in') return;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => sub.remove();
  }, [status, refresh]);

  const value: Session = {
    status, user, deviceName, welcome, clearWelcome: () => setWelcome(false),
    signIn: async (r, isNew) => {
      setToken(r.token);
      await secure.set('weft.token', r.token);
      cache.set('weft.me', { user: r.user, device: r.device, connectionCount: 0 });
      setUserState(r.user); setDeviceName(r.device.name); setConnections([]); setLoaded(false);
      setWelcome(isNew); setStatus('in');
    },
    signOut: async () => { try { await api.logout(); } catch {} await wipe(); },
    forget: wipe,
    setUser: (u) => { setUserState(u); cache.get<Me>('weft.me').then((m) => m && cache.set('weft.me', { ...m, user: u })); },
    connections, loaded, offline, refresh,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
