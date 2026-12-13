import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, BackHandler, Easing, Image, KeyboardAvoidingView, Pressable, StyleProp, Text, TextInput, TextStyle, View, ViewStyle, Keyboard, Platform, PanResponder,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts, native, useTheme, badgeColors } from '../theme';
import { Icon, IconName } from './Icon';
import { photo } from '../api';

/* ---------- text ---------- */
type Kind = 'display' | 'title' | 'body' | 'small' | 'label' | 'mono';
export function T({ kind = 'body', color, style, children, ...rest }: {
  kind?: Kind; color?: string; style?: StyleProp<TextStyle>; children?: React.ReactNode; numberOfLines?: number; selectable?: boolean; adjustsFontSizeToFit?: boolean;
}) {
  const { p } = useTheme();
  const base: Record<Kind, TextStyle> = {
    display: { fontFamily: fonts.black, fontSize: 38, lineHeight: 40, letterSpacing: -1.2 },
    title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 28, letterSpacing: -0.6 },
    body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
    small: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
    label: { fontFamily: fonts.monoBold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' },
    mono: { fontFamily: fonts.mono, fontSize: 15, lineHeight: 20 },
  };
  return (
    <Text {...rest} style={[base[kind], { color: color ?? p.ink }, style]}>
      {children}
    </Text>
  );
}

/* ---------- entrance animation ---------- */
export function Reveal({ delay = 0, y = 16, children, style }: { delay?: number; y?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { dur } = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: dur(520), delay: dur(delay), easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, []); // eslint-disable-line
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/* ---------- button: a flat face on a solid offset shadow that it presses into ---------- */
export function Button({
  label, onPress, kind = 'primary', loading, disabled, icon, style,
}: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const { p, buzz, dur } = useTheme();
  const press = useRef(new Animated.Value(0)).current;
  const off = 4;
  const face = kind === 'primary' ? p.lime : kind === 'danger' ? p.danger : kind === 'secondary' ? p.panel : 'transparent';
  const text = kind === 'primary' ? p.limeInk : kind === 'danger' ? '#fff' : p.ink;
  const flat = kind === 'ghost';
  const to = (n: number) => Animated.timing(press, { toValue: n, duration: dur(90), useNativeDriver: native }).start();
  const blocked = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!blocked }}
      disabled={blocked}
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      onPress={() => { buzz('tap'); onPress(); }}
      style={[{ opacity: disabled ? 0.45 : 1 }, style]}
    >
      <View style={{ paddingRight: flat ? 0 : off, paddingBottom: flat ? 0 : off }}>
        {!flat && <View style={{ position: 'absolute', left: off, top: off, right: 0, bottom: 0, backgroundColor: p.ink, borderRadius: 4 }} />}
        <Animated.View
          style={{
            backgroundColor: face, borderWidth: flat ? 0 : 2, borderColor: p.ink, borderRadius: 4,
            minHeight: 54, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10,
            transform: [
              { translateX: press.interpolate({ inputRange: [0, 1], outputRange: [0, flat ? 0 : off] }) },
              { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, flat ? 0 : off] }) },
            ],
          }}
        >
          {loading ? <Dots color={text} /> : (
            <>
              {icon && <Icon name={icon} size={20} color={text} />}
              <T kind="body" color={text} style={{ fontFamily: fonts.bold, fontSize: 16 }}>{label}</T>
            </>
          )}
        </Animated.View>
      </View>
    </Pressable>
  );
}

export function Dots({ color }: { color: string }) {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(Animated.sequence([
        Animated.delay(i * 140),
        Animated.timing(v, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: native }),
        Animated.delay((2 - i) * 140),
      ])),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View style={{ flexDirection: 'row', gap: 6, height: 22, alignItems: 'center' }}>
      {vals.map((v, i) => (
        <Animated.View key={i} style={{ width: 8, height: 8, backgroundColor: color, borderRadius: 4, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [3, -4] }) }] }} />
      ))}
    </View>
  );
}

/* ---------- round icon button ---------- */
export function IconButton({ icon, onPress, label, size = 44 }: { icon: IconName; onPress: () => void; label: string; size?: number }) {
  const { p, buzz } = useTheme();
  const s = useRef(new Animated.Value(1)).current;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} hitSlop={8}
      onPressIn={() => Animated.spring(s, { toValue: 0.88, useNativeDriver: native, speed: 40 }).start()}
      onPressOut={() => Animated.spring(s, { toValue: 1, useNativeDriver: native, speed: 20, bounciness: 14 }).start()}
      onPress={() => { buzz('tap'); onPress(); }}
    >
      <Animated.View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: p.ink, borderRadius: 4, backgroundColor: p.panel, transform: [{ scale: s }] }}>
        <Icon name={icon} color={p.ink} size={20} />
      </Animated.View>
    </Pressable>
  );
}

/* ---------- avatar ---------- */
export function Avatar({ name, url, size = 44, index, ring }: { name: string; url: string | null; size?: number; index?: number; ring?: boolean }) {
  const { p } = useTheme();
  const colors = badgeColors(p);
  const hash = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  const bg = colors[(index ?? hash) % 3];
  const uri = photo(url);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderWidth: ring ? 2 : 0, borderColor: p.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {uri && !failed ? (
        <Image source={{ uri }} style={{ width: size, height: size }} onError={() => setFailed(true)} accessibilityLabel={`${name}'s picture`} />
      ) : (
        <T kind="body" color="#fff" style={{ fontFamily: fonts.bold, fontSize: size * 0.38, lineHeight: size * 0.45 }}>{initials || '?'}</T>
      )}
    </View>
  );
}

/* ---------- shaking helper ---------- */
export function useShake() {
  const v = useRef(new Animated.Value(0)).current;
  const { dur } = useTheme();
  const shake = useCallback(() => {
    if (dur(1) === 0) return;
    Animated.sequence([10, -9, 7, -5, 3, 0].map((n) => Animated.timing(v, { toValue: n, duration: 55, useNativeDriver: native }))).start();
  }, [v, dur]);
  return { shake, style: { transform: [{ translateX: v }] } };
}

/* ---------- text fields ---------- */
export function Field({
  label, value, onChangeText, error, prefix, ...rest
}: {
  label: string; value: string; onChangeText: (s: string) => void; error?: string | null; prefix?: string;
  placeholder?: string; keyboardType?: 'default' | 'phone-pad' | 'number-pad' | 'url'; maxLength?: number; autoFocus?: boolean; autoComplete?: any;
  textContentType?: any; autoCapitalize?: 'none' | 'words' | 'sentences'; autoCorrect?: boolean; onSubmitEditing?: () => void; returnKeyType?: any; id?: string;
}) {
  const { p } = useTheme();
  const [focus, setFocus] = useState(false);
  const { shake, style } = useShake();
  useEffect(() => { if (error) shake(); }, [error]); // eslint-disable-line
  const border = error ? p.danger : focus ? p.a : p.ink;
  return (
    <Animated.View style={[{ gap: 8 }, style]}>
      <T kind="label" color={error ? p.danger : focus ? p.a : p.soft}>{label}</T>
      <View style={{ flexDirection: 'row', borderWidth: 2, borderColor: border, backgroundColor: p.panel, borderRadius: 4, minHeight: 56 }}>
        {prefix ? (
          <View style={{ paddingHorizontal: 14, justifyContent: 'center', borderRightWidth: 2, borderRightColor: border, backgroundColor: p.ground }}>
            <T kind="mono" color={p.ink} style={{ fontFamily: fonts.monoBold }}>{prefix}</T>
          </View>
        ) : null}
        <TextInput
          {...rest}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          placeholderTextColor={p.soft + '99'}
          accessibilityLabel={label}
          selectionColor={p.a}
          style={[{ flex: 1, paddingHorizontal: 14, fontFamily: prefix ? fonts.monoBold : fonts.medium, fontSize: 18, color: p.ink }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
        />
      </View>
      {error ? <T kind="small" color={p.danger}>{error}</T> : null}
    </Animated.View>
  );
}

/* ---------- six-box code input ---------- */
export function CodeInput({ value, onChange, onComplete, error, autoFocus, disabled }: {
  value: string; onChange: (v: string) => void; onComplete?: (v: string) => void; error?: boolean; autoFocus?: boolean; disabled?: boolean;
}) {
  const { p } = useTheme();
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [focus, setFocus] = useState(false);
  const { shake, style } = useShake();
  useEffect(() => { if (error) shake(); }, [error, value === '' ? 'x' : 'y']); // eslint-disable-line
  const set = (t: string) => {
    const v = t.replace(/\D/g, '').slice(0, 6);
    onChange(v);
    if (v.length === 6) { Keyboard.dismiss(); onComplete?.(v); }
  };
  return (
    <Animated.View style={style}>
      <Pressable onPress={() => ref.current?.focus()} accessibilityLabel="Six digit code">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const active = focus && i === Math.min(value.length, 5);
            return (
              <View key={i} style={{ flex: 1, height: 62, maxWidth: 58, borderWidth: 2, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: p.panel, borderColor: error ? p.danger : active ? p.a : p.ink }}>
                <T kind="title" style={{ fontFamily: fonts.monoBold, fontSize: 26 }}>{value[i] ?? ''}</T>
                {active && <View style={{ position: 'absolute', bottom: 10, width: 14, height: 3, backgroundColor: p.a }} />}
              </View>
            );
          })}
        </View>
        <TextInput
          ref={ref} value={value} onChangeText={set} keyboardType="number-pad" maxLength={6} autoFocus={autoFocus} editable={!disabled}
          textContentType="oneTimeCode" autoComplete="sms-otp" onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          caretHidden style={{ position: 'absolute', width: '100%', height: '100%', opacity: 0.02 }}
        />
      </Pressable>
    </Animated.View>
  );
}

/* ---------- switch and segmented control ---------- */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { p, dur, buzz } = useTheme();
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.timing(v, { toValue: value ? 1 : 0, duration: dur(180), easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [value]); // eslint-disable-line
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => { buzz('tap'); onChange(!value); }} hitSlop={8}>
      <Animated.View style={{ width: 54, height: 30, borderWidth: 2, borderColor: p.ink, borderRadius: 4, justifyContent: 'center', backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [p.ground, p.lime] }) }}>
        <Animated.View style={{ width: 18, height: 18, backgroundColor: p.ink, marginLeft: v.interpolate({ inputRange: [0, 1], outputRange: [4, 28] }) }} />
      </Animated.View>
    </Pressable>
  );
}

export function Segmented<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const { p, dur, buzz } = useTheme();
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useRef(new Animated.Value(idx)).current;
  useEffect(() => { Animated.timing(x, { toValue: idx, duration: dur(220), easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [idx]); // eslint-disable-line
  const cell = w / options.length;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', borderWidth: 2, borderColor: p.ink, borderRadius: 4, backgroundColor: p.panel }}>
      {w > 0 && <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, width: cell, backgroundColor: p.ink, left: x.interpolate({ inputRange: options.map((_, i) => i), outputRange: options.map((_, i) => i * cell) }) }} />}
      {options.map((o) => (
        <Pressable key={o.key} accessibilityRole="tab" accessibilityState={{ selected: o.key === value }} style={{ flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' }} onPress={() => { buzz('tap'); onChange(o.key); }}>
          <T kind="small" color={o.key === value ? p.ground : p.ink} style={{ fontFamily: fonts.bold }}>{o.label}</T>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------- toast ---------- */
type ToastFn = (msg: string, kind?: 'ok' | 'error') => void;
const ToastCtx = createContext<ToastFn>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children, top }: { children: React.ReactNode; top: number }) {
  const { p, dur, buzz } = useTheme();
  const [t, setT] = useState<{ msg: string; kind: 'ok' | 'error'; n: number } | null>(null);
  const v = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback<ToastFn>((msg, kind = 'ok') => {
    clearTimeout(timer.current);
    buzz(kind === 'ok' ? 'ok' : 'error');
    setT((o) => ({ msg, kind, n: (o?.n ?? 0) + 1 }));
    Animated.timing(v, { toValue: 1, duration: dur(260), easing: Easing.out(Easing.back(1.4)), useNativeDriver: native }).start();
    timer.current = setTimeout(() => Animated.timing(v, { toValue: 0, duration: dur(220), useNativeDriver: native }).start(), 3000);
  }, [v, dur, buzz]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, top: top + 8, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }], zIndex: 100 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: p.board, borderWidth: 2, borderColor: t.kind === 'ok' ? p.lime : p.b, padding: 14, borderRadius: 4 }}>
            <View style={{ width: 10, height: 10, backgroundColor: t.kind === 'ok' ? p.lime : p.b }} />
            <T kind="small" color={p.boardInk} style={{ flex: 1, fontFamily: fonts.semi }}>{t.msg}</T>
          </View>
        </Animated.View>
      )}
    </ToastCtx.Provider>
  );
}

/* ---------- bottom sheet ---------- */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const { p, dur } = useTheme();
  const ins = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(open);
  const [h, setH] = useState(400);
  useEffect(() => {
    if (open) { setMounted(true); Animated.timing(v, { toValue: 1, duration: dur(280), easing: Easing.out(Easing.cubic), useNativeDriver: native }).start(); }
    else Animated.timing(v, { toValue: 0, duration: dur(200), easing: Easing.in(Easing.cubic), useNativeDriver: native }).start(({ finished }) => finished && setMounted(false));
  }, [open]); // eslint-disable-line
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => sub.remove();
  }, [open, onClose]);
  if (!mounted) return null;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 50, justifyContent: 'flex-end' }}>
      <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: p.scrim, opacity: v }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        onLayout={(e) => setH(e.nativeEvent.layout.height)}
        style={{ backgroundColor: p.panel, borderTopWidth: 2, borderColor: p.ink, padding: 22, paddingBottom: Math.max(30, ins.bottom + 18), gap: 16, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [h + 40, 0] }) }] }}
      >
        <View style={{ alignSelf: 'center', width: 44, height: 4, backgroundColor: p.line }} />
        {children}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

/* ---------- row used in lists ---------- */
export function Row({ icon, label, value, onPress, danger, last }: { icon?: IconName; label: string; value?: string; onPress?: () => void; danger?: boolean; last?: boolean }) {
  const { p, buzz } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: last ? 0 : 1, borderBottomColor: p.line }}>
      {icon && <Icon name={icon} size={20} color={danger ? p.danger : p.ink} />}
      <T kind="body" color={danger ? p.danger : p.ink} style={{ flex: 1, fontFamily: fonts.semi }}>{label}</T>
      {value ? <T kind="mono" color={p.soft} style={{ fontSize: 13 }}>{value}</T> : null}
      {onPress ? <Icon name="chevron" size={16} color={p.soft} /> : null}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={() => { buzz('tap'); onPress(); }}>{body}</Pressable> : body;
}

export const useSwipeClose = (onClose: () => void) =>
  useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dx < -12 && Math.abs(g.dy) < 20,
    onPanResponderRelease: (_, g) => { if (g.dx < -40) onClose(); },
  }), [onClose]);
