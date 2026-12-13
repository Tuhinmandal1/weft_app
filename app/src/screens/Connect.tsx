import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, BackHandler, Easing, Linking, Pressable, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '../components/Screen';
import { Icon } from '../components/Icon';
import { Button, CodeInput, Dots, IconButton, Reveal, Segmented, T, useToast } from '../components/ui';
import { api, ApiError, Connection } from '../api';
import { useNav } from '../nav';
import { useSession } from '../session';
import { fonts, native, useTheme } from '../theme';

type Tab = 'show' | 'enter';

function MergeMark({ name }: { name: string }) {
  const { p, dur, buzz } = useTheme();
  const slide = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(slide, { toValue: 1, duration: dur(650), easing: Easing.inOut(Easing.cubic), useNativeDriver: native }),
      Animated.spring(pop, { toValue: 1, useNativeDriver: native, bounciness: 14 }),
    ]).start();
    buzz('ok');
  }, []); // eslint-disable-line
  const d = 36;
  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      <View style={{ width: 240, height: 96, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 68, height: 68, borderRadius: 34, backgroundColor: p.a, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-d * 2.6, -d] }) }] }}>
          <T kind="title" color="#fff" style={{ fontFamily: fonts.monoBold }}>A</T>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', width: 68, height: 68, borderRadius: 34, backgroundColor: p.b, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [d * 2.6, d] }) }] }}>
          <T kind="title" color="#fff" style={{ fontFamily: fonts.monoBold }}>B</T>
        </Animated.View>
        <Animated.View style={{ width: 38, height: 38, backgroundColor: p.lime, borderWidth: 2, borderColor: p.ink, alignItems: 'center', justifyContent: 'center', opacity: pop, transform: [{ scale: pop }, { rotate: pop.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) }] }}>
          <Icon name="check" size={22} color={p.ink} stroke={3} />
        </Animated.View>
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <T kind="display" style={{ fontSize: 32, lineHeight: 35 }}>Connected</T>
        <T kind="body" color={p.soft} style={{ textAlign: 'center' }}>You are now linked to <T kind="body" style={{ fontFamily: fonts.bold }}>{name}</T>.</T>
      </View>
    </View>
  );
}

function Pulse() {
  const { p, prefs } = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (prefs.reduceMotion) return;
    const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: native }));
    l.start();
    return () => l.stop();
  }, [prefs.reduceMotion, v]);
  return (
    <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: p.a, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.4] }) }] }} />
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.a }} />
    </View>
  );
}

const steps = ['Open Weft on both phones and log in.', 'On one phone, tap Show my code.', 'On the other, type the code or scan the QR.'];

export default function Connect() {
  const { p } = useTheme();
  const nav = useNav();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const { refresh } = useSession();
  const [tab, setTab] = useState<Tab>('show');
  const [joined, setJoined] = useState<Connection | null>(null);

  /* ----- show my code ----- */
  const [code, setCode] = useState<string | null>(null);
  const [expires, setExpires] = useState(0);
  const [ttl, setTtl] = useState(300);
  const [now, setNow] = useState(Date.now());
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const fetching = useRef(false);

  const newCode = useCallback(async () => {
    if (fetching.current) return;
    fetching.current = true; setCodeErr(null);
    try {
      const r = await api.newCode();
      const localTtl = r.ttl || 300;
      setCode(r.code);
      setExpires(Date.now() + localTtl * 1000);
      setTtl(localTtl);
    }
    catch (e) { setCodeErr((e as ApiError).message); setCode(null); }
    finally { fetching.current = false; }
  }, []);

  const onJoined = useCallback((c: Connection) => { setJoined(c); refresh(); }, [refresh]);

  useEffect(() => { if (tab === 'show' && !joined && !code && !codeErr) newCode(); }, [tab, joined, code, codeErr, newCode]);

  useEffect(() => {
    if (tab !== 'show' || joined) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [tab, joined]);

  useEffect(() => { if (code && now > expires && !fetching.current) newCode(); }, [now, code, expires, newCode]);

  useEffect(() => {
    if (tab !== 'show' || joined || !code) return;
    let stop = false;
    const t = setInterval(async () => {
      try {
        const r = await api.codeStatus();
        if (!stop && r.status === 'joined' && r.connection) onJoined(r.connection);
      } catch {}
    }, 2000);
    return () => { stop = true; clearInterval(t); };
  }, [tab, joined, code, onJoined]);

  const left = Math.max(0, Math.round((expires - now) / 1000));
  const frac = code ? Math.min(1, left / ttl) : 0;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  const spaced = code ? `${code.slice(0, 3)} ${code.slice(3)}` : '--- ---';

  const copy = async () => {
    if (!code) return;
    try { await Clipboard.setStringAsync(code); toast('Code copied'); } catch { toast('Could not copy', 'error'); }
  };
  const share = async () => {
    if (!code) return;
    try { await Share.share({ message: `Connect to my phone on Weft. Open Weft, tap New connection, choose Enter a code and type ${spaced}. The code works for 5 minutes.` }); } catch {}
  };

  /* ----- enter a code ----- */
  const [entry, setEntry] = useState('');
  const [entryErr, setEntryErr] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [scan, setScan] = useState(false);
  const [perm, askPerm] = useCameraPermissions();
  const lock = useRef(false);

  const join = async (c: string) => {
    if (joining) return;
    setJoining(true); setEntryErr(null);
    try { const r = await api.join(c); onJoined(r.connection); }
    catch (e) { setEntryErr((e as ApiError).message); setTimeout(() => setEntry(''), 450); }
    finally { setJoining(false); lock.current = false; }
  };

  useEffect(() => {
    if (!scan) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setScan(false); return true; });
    return () => sub.remove();
  }, [scan]);

  const openScan = async () => {
    if (!perm?.granted) {
      const r = await askPerm();
      if (!r.granted) {
        if (!r.canAskAgain) {
          Alert.alert(
            'Camera access needed',
            'Allow camera access in Settings to scan QR codes, or type the 6-digit code instead.',
            [{ text: 'Type code', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings().catch(() => {}) }],
          );
        } else {
          toast('Camera is off. Type the code instead.', 'error');
        }
        return;
      }
    }
    lock.current = false; setScan(true);
  };
  const onScanned = ({ data }: { data: string }) => {
    if (lock.current) return;
    const m = /^weft:\/\/connect\/(\d{6})$/.exec(data.trim());
    if (!m) return;
    lock.current = true; setScan(false); setEntry(m[1]); join(m[1]);
  };

  const reset = () => { setJoined(null); setCode(null); setEntry(''); setEntryErr(null); };

  if (scan) {
    return (
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onScanned}
          onMountError={() => { setScan(false); toast('Could not start camera. Type the code instead.', 'error'); }}
        />
        <View style={{ position: 'absolute', top: ins.top + 10, left: 20 }}>
          <IconButton icon="close" label="Close scanner" onPress={() => setScan(false)} />
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
          <View style={{ width: 240, height: 240, borderWidth: 3, borderColor: p.lime }} />
        </View>
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: ins.bottom + 40, backgroundColor: p.board, padding: 16, borderWidth: 2, borderColor: p.lime }}>
          <T kind="small" color={p.boardInk} style={{ textAlign: 'center', fontFamily: fonts.semi }}>Point at the QR code on your other phone</T>
        </View>
      </View>
    );
  }

  return (
    <Screen onBack={nav.pop} title="New connection">
      {joined ? (
        <View style={{ flex: 1, justifyContent: 'center', gap: 32, paddingVertical: 24 }}>
          <MergeMark name={`${joined.peer.userName}'s ${joined.peer.deviceName}`} />
          <View style={{ gap: 12 }}>
            <Button label="Done" onPress={nav.pop} />
            <Button label="Connect another phone" kind="secondary" onPress={reset} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 22, paddingTop: 14 }}>
          <Reveal>
            <View style={{ gap: 10 }}>
              {steps.map((s, i) => (
                <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: [p.a, p.b, p.c][i], alignItems: 'center', justifyContent: 'center' }}>
                    <T kind="small" color="#fff" style={{ fontFamily: fonts.monoBold, fontSize: 12, lineHeight: 15 }}>{i + 1}</T>
                  </View>
                  <T kind="small" style={{ flex: 1 }}>{s}</T>
                </View>
              ))}
            </View>
          </Reveal>

          <Reveal delay={100}>
            <Segmented value={tab} onChange={setTab} options={[{ key: 'show', label: 'Show my code' }, { key: 'enter', label: 'Enter a code' }]} />
          </Reveal>

          {tab === 'show' ? (
            <View key="show" style={{ gap: 18 }}>
              {codeErr ? (
                <View style={{ gap: 14 }}>
                  <T kind="body" color={p.danger}>{codeErr}</T>
                  <Button label="Try again" kind="secondary" onPress={newCode} />
                </View>
              ) : (
                <Reveal style={{ gap: 18 }}>
                  <View style={{ alignSelf: 'center', backgroundColor: '#fff', padding: 14, borderWidth: 2, borderColor: p.ink }}>
                    {code ? <QRCode value={`weft://connect/${code}`} size={168} color="#1B1735" backgroundColor="#fff" /> : <View style={{ width: 168, height: 168, alignItems: 'center', justifyContent: 'center' }}><Dots color="#1B1735" /></View>}
                  </View>
                  <Pressable onPress={copy} accessibilityRole="button" accessibilityLabel={`Code ${spaced}. Tap to copy`} style={{ alignItems: 'center', gap: 6 }}>
                    <T kind="label" color={p.soft}>Or type this code · tap to copy</T>
                    <T kind="display" adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.monoBold, fontSize: 46, lineHeight: 52, letterSpacing: 2 }}>{spaced}</T>
                  </Pressable>
                  <View style={{ gap: 8 }}>
                    <View style={{ height: 6, backgroundColor: p.line }}>
                      <View style={{ height: 6, width: `${frac * 100}%`, backgroundColor: left < 60 ? p.b : p.c }} />
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T kind="small" color={p.soft}>A new code appears by itself</T>
                      <T kind="mono" color={p.soft} style={{ fontSize: 13 }}>{mm}</T>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Button label="Copy" icon="copy" kind="secondary" onPress={copy} style={{ flex: 1 }} />
                    <Button label="Share" icon="share" kind="secondary" onPress={share} style={{ flex: 1 }} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'center', paddingVertical: 6 }}>
                    <Pulse />
                    <T kind="small" color={p.soft}>Waiting for the other phone</T>
                  </View>
                </Reveal>
              )}
            </View>
          ) : (
            <Reveal key="enter" style={{ gap: 18 }}>
              <T kind="body" color={p.soft}>On the other phone, tap Show my code. Then type the 6 digits here, or scan its QR.</T>
              <CodeInput value={entry} onChange={(v) => { setEntry(v); setEntryErr(null); }} onComplete={join} error={!!entryErr} autoFocus disabled={joining} />
              <View style={{ minHeight: 22 }}>
                {joining ? <Dots color={p.a} /> : entryErr ? <T kind="small" color={p.danger}>{entryErr}</T> : null}
              </View>
              <Button label="Scan QR code" icon="scan" kind="secondary" onPress={openScan} />
            </Reveal>
          )}
        </View>
      )}
    </Screen>
  );
}
