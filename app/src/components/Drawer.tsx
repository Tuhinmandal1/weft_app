import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, T, useSwipeClose } from './ui';
import { Icon, IconName } from './Icon';
import { Braid } from './Braid';
import { fonts, native, useTheme } from '../theme';
import { useSession } from '../session';
import { prettyPhone } from '../util';

const items: { key: 'profile' | 'settings' | 'connect'; label: string; icon: IconName }[] = [
  { key: 'profile', label: 'Profile', icon: 'user' },
  { key: 'settings', label: 'Settings', icon: 'gear' },
  { key: 'connect', label: 'New connection', icon: 'link' },
];

export function Drawer({ open, onClose, onGo, onLogout }: { open: boolean; onClose: () => void; onGo: (k: 'profile' | 'settings' | 'connect') => void; onLogout: () => void }) {
  const { p, dur, buzz } = useTheme();
  const { user, connections } = useSession();
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const w = Math.min(330, width * 0.84);
  const v = useRef(new Animated.Value(0)).current;
  const stag = useRef(items.concat([{ key: 'x' as any, label: '', icon: 'user' }]).map(() => new Animated.Value(0))).current;
  const [mounted, setMounted] = useState(open);
  const swipe = useSwipeClose(onClose);

  useEffect(() => {
    if (open) {
      setMounted(true);
      Animated.timing(v, { toValue: 1, duration: dur(320), easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
      Animated.stagger(dur(60), stag.map((s) => Animated.timing(s, { toValue: 1, duration: dur(320), delay: dur(120), easing: Easing.out(Easing.cubic), useNativeDriver: native }))).start();
    } else {
      Animated.timing(v, { toValue: 0, duration: dur(230), easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(({ finished }) => {
        if (finished) { setMounted(false); stag.forEach((s) => s.setValue(0)); }
      });
    }
  }, [open]); // eslint-disable-line

  if (!mounted || !user) return null;
  const count = connections.length;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 40 }} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: p.scrim, opacity: v }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close menu" />
      </Animated.View>
      <Animated.View
        {...swipe.panHandlers}
        accessibilityViewIsModal
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, backgroundColor: p.panel, borderRightWidth: 2, borderColor: p.ink, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-w - 4, 0] }) }] }}
      >
        <View style={{ backgroundColor: p.board, paddingTop: ins.top + 22, paddingHorizontal: 22, paddingBottom: 22, gap: 14, overflow: 'hidden' }}>
          <Avatar name={user.name} url={user.photoUrl} size={68} ring />
          <View style={{ gap: 3 }}>
            <T kind="title" color={p.boardInk} numberOfLines={1}>{user.name}</T>
            <T kind="mono" color={p.boardInk} style={{ fontSize: 13, opacity: 0.7 }}>{prettyPhone(user.phone)}</T>
          </View>
          <View style={{ marginHorizontal: -22, marginTop: 4 }}>
            <Braid width={w} height={30} wave={60} thickness={3} bg={p.board} amp={8} />
          </View>
        </View>

        <View style={{ paddingHorizontal: 12, paddingTop: 14, flex: 1 }}>
          {items.map((it, i) => (
            <Animated.View key={it.key} style={{ opacity: stag[i], transform: [{ translateX: stag[i].interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }] }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => { buzz('tap'); onGo(it.key); }}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, paddingHorizontal: 12, backgroundColor: pressed ? p.ground : 'transparent' })}
              >
                <Icon name={it.icon} size={22} color={p.ink} />
                <T kind="body" style={{ flex: 1, fontFamily: fonts.bold, fontSize: 17 }}>{it.label}</T>
                {it.key === 'connect' ? (
                  <View style={{ minWidth: 28, height: 24, paddingHorizontal: 6, backgroundColor: p.lime, borderWidth: 2, borderColor: p.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <T kind="small" color={p.limeInk} style={{ fontFamily: fonts.monoBold, fontSize: 12, lineHeight: 15 }}>{count}</T>
                  </View>
                ) : null}
              </Pressable>
            </Animated.View>
          ))}
        </View>

        <Animated.View style={{ opacity: stag[3], paddingHorizontal: 12, paddingBottom: ins.bottom + 16, borderTopWidth: 1, borderTopColor: p.line }}>
          <Pressable onPress={() => { buzz('tap'); onLogout(); }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 18, paddingHorizontal: 12 }}>
            <Icon name="logout" size={20} color={p.soft} />
            <T kind="body" color={p.soft} style={{ fontFamily: fonts.semi }}>Log out</T>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
