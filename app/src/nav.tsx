import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, View } from 'react-native';
import { native, useTheme } from './theme';

export type RouteName = 'welcome' | 'signup' | 'login' | 'otp' | 'home' | 'profile' | 'settings' | 'connect';
type Route = { name: RouteName; params?: any; key: number };
type Nav = { push: (n: RouteName, params?: any) => void; pop: () => void; replace: (n: RouteName, params?: any) => void; route: Route; canGoBack: boolean };
const Ctx = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(Ctx);

export function Navigator({ initial, screens }: { initial: RouteName; screens: Record<RouteName, React.ComponentType<any>> }) {
  const { dur, p } = useTheme();
  const k = useRef(1);
  const [stack, setStack] = useState<Route[]>([{ name: initial, key: 0 }]);
  const dir = useRef<'fwd' | 'back'>('fwd');
  const v = useRef(new Animated.Value(1)).current;
  const top = stack[stack.length - 1];

  const run = useCallback(() => {
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: dur(340), easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v, dur]);
  const push = useCallback((name: RouteName, params?: any) => {
    dir.current = 'fwd';
    setStack((s) => (s[s.length - 1]?.name === name ? s : [...s, { name, params, key: k.current++ }]));
  }, []);
  const replace = useCallback((name: RouteName, params?: any) => { dir.current = 'fwd'; setStack((s) => [...s.slice(0, -1), { name, params, key: k.current++ }]); }, []);
  const pop = useCallback(() => { dir.current = 'back'; setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)); }, []);
  // The animation must start after the new screen has mounted, or it is cancelled with the old one.
  const first = useRef(true);
  useLayoutEffect(() => { if (first.current) { first.current = false; return; } run(); }, [top.key]); // eslint-disable-line

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) { pop(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, pop]);

  const Screen = screens[top.name];
  const from = dir.current === 'fwd' ? 36 : -24;
  return (
    <Ctx.Provider value={{ push, pop, replace, route: top, canGoBack: stack.length > 1 }}>
      <View style={{ flex: 1, backgroundColor: p.ground }}>
        <Animated.View key={top.key} style={{ flex: 1, opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }}>
          <Screen {...(top.params || {})} />
        </Animated.View>
      </View>
    </Ctx.Provider>
  );
}
