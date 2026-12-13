import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

export type Palette = {
  ground: string; panel: string; ink: string; soft: string; line: string;
  a: string; b: string; c: string; lime: string; limeInk: string;
  board: string; boardInk: string; danger: string; scrim: string;
};

const light: Palette = {
  ground: '#ECEAF6', panel: '#F8F7FD', ink: '#1B1735', soft: '#5A5777', line: '#CFCBE6',
  a: '#5B3DF5', b: '#F2542D', c: '#0E9F8A', lime: '#D6FF3D', limeInk: '#1B1735',
  board: '#16122E', boardInk: '#EDEBFF', danger: '#D63A14', scrim: 'rgba(22,18,46,0.55)',
};
const dark: Palette = {
  ground: '#14112A', panel: '#1E1A40', ink: '#EDEBFF', soft: '#A19DC4', line: '#363063',
  a: '#9C86FF', b: '#FF7A57', c: '#33D1B8', lime: '#D6FF3D', limeInk: '#1B1735',
  board: '#0C0A1C', boardInk: '#EDEBFF', danger: '#FF7A57', scrim: 'rgba(5,4,15,0.7)',
};

export const fonts = {
  body: 'Archivo_400Regular',
  medium: 'Archivo_500Medium',
  semi: 'Archivo_600SemiBold',
  bold: 'Archivo_700Bold',
  black: 'Archivo_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

export const native = Platform.OS !== 'web';

type Prefs = { theme: 'system' | 'light' | 'dark'; reduceMotion: boolean; haptics: boolean };
type Ctx = {
  p: Palette; dark: boolean; prefs: Prefs; setPrefs: (n: Partial<Prefs>) => void;
  dur: (ms: number) => number; buzz: (kind?: 'tap' | 'ok' | 'error') => void;
};
const ThemeCtx = createContext<Ctx>(null as unknown as Ctx);
export const useTheme = () => useContext(ThemeCtx);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [prefs, setPrefsState] = useState<Prefs>({ theme: 'system', reduceMotion: false, haptics: true });

  useEffect(() => {
    (async () => {
      let saved: Partial<Prefs> | null = null;
      try { saved = JSON.parse((await AsyncStorage.getItem('weft.prefs')) || 'null'); } catch {}
      let sysReduce = false;
      try { sysReduce = await AccessibilityInfo.isReduceMotionEnabled(); } catch {}
      setPrefsState((cur) => ({ ...cur, reduceMotion: sysReduce, ...(saved || {}) }));
    })();
  }, []);

  const value = useMemo<Ctx>(() => {
    const isDark = prefs.theme === 'system' ? system === 'dark' : prefs.theme === 'dark';
    return {
      p: isDark ? dark : light,
      dark: isDark,
      prefs,
      setPrefs: (n) =>
        setPrefsState((cur) => {
          const next = { ...cur, ...n };
          AsyncStorage.setItem('weft.prefs', JSON.stringify(next)).catch(() => {});
          return next;
        }),
      dur: (ms) => (prefs.reduceMotion ? 0 : ms),
      buzz: (kind = 'tap') => {
        if (!prefs.haptics || !native) return;
        try {
          if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          else Haptics.notificationAsync(kind === 'ok' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
        } catch {}
      },
    };
  }, [prefs, system]);

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const badgeColors = (p: Palette) => [p.a, p.b, p.c];
export const letterFor = (i: number) => String.fromCharCode(65 + (i % 26));
