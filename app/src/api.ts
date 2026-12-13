import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import { deviceId } from './storage';

const SERVER_KEY = 'weft.apiUrl';
export const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000').replace(/\/$/, '');

let currentApiUrl = DEFAULT_API_URL;
const listeners = new Set<(u: string) => void>();

export function normalizeApiUrl(raw: string): string {
  let u = raw.trim().replace(/\/+$/, '');
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) {
    const isLocalOrIp = /^(localhost|127\.0\.0\.1|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/|$)/i.test(u) || /:\d+(\/|$)/.test(u);
    u = (isLocalOrIp ? 'http://' : 'https://') + u;
  }
  return u;
}

export const getApiUrl = () => currentApiUrl;
export const isLocalhostUrl = (url = currentApiUrl) => /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url);

export async function initApiUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(SERVER_KEY);
    if (saved) {
      const norm = normalizeApiUrl(saved);
      if (norm) currentApiUrl = norm;
    }
  } catch {}
  listeners.forEach((fn) => fn(currentApiUrl));
  return currentApiUrl;
}

export async function setApiUrl(raw: string | null): Promise<string> {
  const next = raw && raw.trim() ? normalizeApiUrl(raw) : DEFAULT_API_URL;
  currentApiUrl = next || DEFAULT_API_URL;
  try {
    if (!raw || !raw.trim() || currentApiUrl === DEFAULT_API_URL) await AsyncStorage.removeItem(SERVER_KEY);
    else await AsyncStorage.setItem(SERVER_KEY, currentApiUrl);
  } catch {}
  listeners.forEach((fn) => fn(currentApiUrl));
  return currentApiUrl;
}

export function useApiUrl(): string {
  const [url, setUrl] = useState(currentApiUrl);
  useEffect(() => {
    setUrl(currentApiUrl);
    listeners.add(setUrl);
    return () => { listeners.delete(setUrl); };
  }, []);
  return url;
}

export async function checkHealth(rawUrl: string): Promise<{ ok: boolean; url: string; testMode?: boolean }> {
  const url = normalizeApiUrl(rawUrl);
  if (!url) throw new ApiError(400, 'bad_url', 'Enter a server address.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10000);
  try {
    const res = await fetch(url + '/health', { method: 'GET', signal: ctl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) throw new ApiError(res.status, 'bad_server', 'That address did not answer like a Weft server.');
    return { ok: true, url, testMode: !!data.testMode };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'offline', 'Could not reach that server. Check the address and connection.');
  } finally {
    clearTimeout(timer);
  }
}

export class ApiError extends Error {
  code: string; status: number;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

let token: string | null = null;
let onUnauthorized: () => void = () => {};
export const setToken = (t: string | null) => { token = t; };
export const setOnUnauthorized = (fn: () => void) => { onUnauthorized = fn; };

async function request<T>(method: string, path: string, body?: unknown, timeoutMs = 20000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(currentApiUrl + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
  } catch {
    throw new ApiError(0, 'offline', 'Cannot reach Weft right now. Check your internet and try again.');
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(res.status, data?.error?.code || 'error', data?.error?.message || 'Something went wrong. Please try again.');
  }
  return data as T;
}

export type User = { id: string; name: string; phone: string; photoUrl: string | null; createdAt: number };
export type Peer = { deviceId: string; deviceName: string; userName: string; photoUrl: string | null; lastSeen: number | null; online: boolean };
export type Connection = { id: string; createdAt: number; peer: Peer };
export type Me = { user: User; device: { id: string; name: string }; connectionCount: number };

export const photo = (url: string | null) => (url ? (/^https?:\/\//i.test(url) ? url : currentApiUrl + url) : null);

export function thisPhoneName() {
  return (Device.modelName || (Platform.OS === 'ios' ? 'iPhone' : Platform.OS === 'android' ? 'Android phone' : 'Browser')).slice(0, 40);
}

export const api = {
  requestOtp: (b: { phone: string; name?: string; mode: 'signup' | 'login' }) =>
    request<{ ok: true; resendIn: number; expiresIn: number; devCode?: string }>('POST', '/auth/otp', b),
  verify: async (phone: string, code: string) =>
    request<{ token: string; user: User; device: { id: string; name: string } }>('POST', '/auth/verify', {
      phone, code, deviceId: await deviceId(), deviceName: thisPhoneName(),
    }),
  logout: () => request('POST', '/auth/logout'),
  me: () => request<Me>('GET', '/me'),
  rename: (name: string) => request<{ user: User }>('PATCH', '/me', { name }),
  setPhoto: (image: string) => request<{ user: User }>('PUT', '/me/photo', { image }, 30000),
  removePhoto: () => request<{ user: User }>('DELETE', '/me/photo'),
  deleteAccount: () => request('DELETE', '/me'),
  connections: () => request<{ count: number; connections: Connection[] }>('GET', '/connections'),
  newCode: () => request<{ code: string; expiresAt: number; ttl: number }>('POST', '/connections/code'),
  codeStatus: () =>
    request<{ status: 'none' | 'waiting' | 'joined'; code?: string; expiresAt?: number; connection?: Connection | null }>('GET', '/connections/code'),
  join: (code: string) => request<{ connection: Connection }>('POST', '/connections/join', { code }),
  disconnect: (id: string) => request('DELETE', '/connections/' + id),
};
