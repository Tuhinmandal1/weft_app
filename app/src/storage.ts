import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const fallbackKey = (key: string) => `weft.fallback.${key}`;

// The login token goes in the phone's secure keystore. Web has none, and some
// Android ROMs throw Keystore errors, so both fall back to AsyncStorage.
export const secure = {
  async get(key: string) {
    if (Platform.OS === 'web') {
      try { return await AsyncStorage.getItem(key); } catch { return null; }
    }
    try {
      const val = await SecureStore.getItemAsync(key);
      if (val !== null) return val;
    } catch {}
    try { return await AsyncStorage.getItem(fallbackKey(key)); } catch { return null; }
  },
  async set(key: string, value: string) {
    if (Platform.OS === 'web') {
      try { await AsyncStorage.setItem(key, value); } catch {}
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
      await AsyncStorage.removeItem(fallbackKey(key)).catch(() => {});
    } catch {
      try { await AsyncStorage.setItem(fallbackKey(key), value); } catch {}
    }
  },
  async del(key: string) {
    if (Platform.OS === 'web') {
      try { await AsyncStorage.removeItem(key); } catch {}
      return;
    }
    try { await SecureStore.deleteItemAsync(key); } catch {}
    try { await AsyncStorage.removeItem(fallbackKey(key)); } catch {}
  },
};

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    try { return JSON.parse((await AsyncStorage.getItem(key)) || 'null'); } catch { return null; }
  },
  async set(key: string, value: unknown) { try { await AsyncStorage.setItem(key, JSON.stringify(value)); } catch {} },
  async del(key: string) { try { await AsyncStorage.removeItem(key); } catch {} },
};

function uuid() {
  const h = '0123456789abcdef';
  let s = '';
  for (let i = 0; i < 32; i++) s += h[Math.floor(Math.random() * 16)];
  return 'dev_' + s;
}
// One id per install. It stays after logout so connections survive logging out.
export async function deviceId() {
  let id = await secure.get('weft.deviceId');
  if (!id) { id = uuid(); await secure.set('weft.deviceId', id); }
  return id;
}
