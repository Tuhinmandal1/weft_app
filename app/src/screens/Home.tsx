import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, Button, Reveal, Sheet, T, useToast } from '../components/ui';
import { Braid } from '../components/Braid';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { api, ApiError, Connection } from '../api';
import { useNav } from '../nav';
import { useSession } from '../session';
import { badgeColors, fonts, letterFor, native, useTheme } from '../theme';
import { fmtDate, seen } from '../util';

function CountUp({ to, color }: { to: number; color: string }) {
  const { dur } = useTheme();
  const v = useRef(new Animated.Value(0)).current;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (dur(1) === 0) { setN(to); return; }
    const id = v.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(v, { toValue: to, duration: dur(700), easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [to]); // eslint-disable-line
  return <T kind="display" color={color} style={{ fontFamily: fonts.monoBold, fontSize: 64, lineHeight: 68, letterSpacing: -2 }}>{n}</T>;
}

export default function Home() {
  const { p } = useTheme();
  const nav = useNav();
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const { user, connections, loaded, offline, refresh, signOut, welcome, clearWelcome } = useSession();
  const [drawer, setDrawer] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [picked, setPicked] = useState<Connection | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [logoutAsk, setLogoutAsk] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 12000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    if (welcome && user) { toast(`Welcome to Weft, ${user.name.split(' ')[0]}`); clearWelcome(); }
  }, [welcome]); // eslint-disable-line

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (picked) { closeSheet(); return true; }
      if (logoutAsk) { setLogoutAsk(false); return true; }
      if (drawer) { setDrawer(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [picked, logoutAsk, drawer]);

  const closeSheet = () => { setConfirm(false); setPicked(null); };
  const go = (k: 'profile' | 'settings' | 'connect') => { setDrawer(false); setTimeout(() => nav.push(k), 180); };
  const pull = useCallback(async () => { setRefreshing(true); await refresh(); setRefreshing(false); }, [refresh]);

  const disconnect = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await api.disconnect(picked.id);
      toast(`Disconnected from ${picked.peer.deviceName}`);
      closeSheet();
      refresh();
    } catch (e) { toast((e as ApiError).message, 'error'); } finally { setBusy(false); }
  };

  if (!user) return null;
  const colors = badgeColors(p);
  const first = user.name.split(' ')[0];
  const count = connections.length;

  return (
    <View style={{ flex: 1, backgroundColor: p.ground }}>
      <ScrollView
        contentContainerStyle={{ paddingTop: ins.top + 10, paddingHorizontal: 20, paddingBottom: ins.bottom + 110, gap: 22 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={p.a} colors={[p.a]} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={() => setDrawer(true)} accessibilityRole="button" accessibilityLabel="Open menu" hitSlop={8}>
            <Avatar name={user.name} url={user.photoUrl} size={48} ring />
            <View style={{ position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, backgroundColor: p.lime, borderWidth: 2, borderColor: p.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="chevron" size={9} color={p.ink} stroke={3.5} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <T kind="label" color={p.soft}>Hello</T>
            <T kind="title" numberOfLines={1}>{first}</T>
          </View>
          {offline ? (
            <View style={{ borderWidth: 2, borderColor: p.b, paddingHorizontal: 8, paddingVertical: 4 }}>
              <T kind="label" color={p.b}>Offline</T>
            </View>
          ) : null}
        </View>

        <Reveal delay={60}>
          <View style={{ backgroundColor: p.board, borderWidth: 2, borderColor: p.ink, padding: 20, overflow: 'hidden', minHeight: 156 }}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, opacity: 0.9 }}>
              <Braid width={width - 44} height={54} wave={110} thickness={4} bg={p.board} amp={16} />
            </View>
            <T kind="label" color={p.lime}>Connected phones</T>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 6 }}>
              <CountUp to={count} color={p.boardInk} />
              <T kind="small" color={p.boardInk} style={{ paddingBottom: 12, opacity: 0.75 }}>{count === 0 ? 'none yet' : count === 1 ? 'other phone' : 'other phones'}</T>
            </View>
          </View>
        </Reveal>

        {loaded && count === 0 ? (
          <Reveal delay={160} style={{ gap: 16, paddingVertical: 8 }}>
            <T kind="title">Link your first phone</T>
            <T kind="body" color={p.soft}>It takes three taps. Open Weft on the other phone, then show a code on one and type it on the other.</T>
            <Button label="Connect a phone" icon="plus" onPress={() => nav.push('connect')} />
          </Reveal>
        ) : null}

        {count > 0 && (
          <View style={{ gap: 12 }}>
            <T kind="label" color={p.soft}>Your connections</T>
            {connections.map((c, i) => (
              <Reveal key={c.id} delay={140 + i * 70}>
                <Pressable
                  onPress={() => setPicked(c)}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.peer.deviceName}, ${seen(c.peer.online, c.peer.lastSeen)}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: p.panel, borderWidth: 2, borderColor: p.ink, padding: 14, transform: [{ translateY: pressed ? 2 : 0 }] })}
                >
                  <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors[i % 3], alignItems: 'center', justifyContent: 'center' }}>
                    <T kind="body" color="#fff" style={{ fontFamily: fonts.monoBold }}>{letterFor(i)}</T>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T kind="body" numberOfLines={1} style={{ fontFamily: fonts.bold }}>{c.peer.deviceName}</T>
                    <T kind="small" color={p.soft} numberOfLines={1}>{c.peer.userName}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={{ width: 8, height: 8, backgroundColor: c.peer.online ? p.c : p.line }} />
                      <T kind="small" color={p.soft} style={{ fontSize: 12 }}>{seen(c.peer.online, c.peer.lastSeen)}</T>
                    </View>
                  </View>
                </Pressable>
              </Reveal>
            ))}
          </View>
        )}
      </ScrollView>

      {count > 0 && (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: ins.bottom + 16 }}>
          <Button label="New connection" icon="plus" onPress={() => nav.push('connect')} />
        </View>
      )}

      <Drawer open={drawer} onClose={() => setDrawer(false)} onGo={go} onLogout={() => { setDrawer(false); setTimeout(() => setLogoutAsk(true), 200); }} />

      <Sheet open={!!picked} onClose={closeSheet}>
        {picked && (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Avatar name={picked.peer.userName} url={picked.peer.photoUrl} size={52} ring />
              <View style={{ flex: 1 }}>
                <T kind="title" numberOfLines={1}>{picked.peer.deviceName}</T>
                <T kind="small" color={p.soft}>{picked.peer.userName}</T>
              </View>
            </View>
            <View style={{ gap: 6 }}>
              <T kind="small" color={p.soft}>{seen(picked.peer.online, picked.peer.lastSeen)}</T>
              <T kind="small" color={p.soft}>Connected on {fmtDate(picked.createdAt)}</T>
            </View>
            {!confirm ? (
              <View style={{ gap: 12 }}>
                <Button label="Disconnect" kind="secondary" icon="trash" onPress={() => setConfirm(true)} />
                <Button label="Close" kind="ghost" onPress={closeSheet} />
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <T kind="body">Disconnect from {picked.peer.deviceName}? The phones stop being linked. You can connect again any time.</T>
                <Button label="Yes, disconnect" kind="danger" loading={busy} onPress={disconnect} />
                <Button label="Keep connected" kind="secondary" onPress={() => setConfirm(false)} />
              </View>
            )}
          </>
        )}
      </Sheet>

      <Sheet open={logoutAsk} onClose={() => setLogoutAsk(false)}>
        <T kind="title">Log out of Weft?</T>
        <T kind="body" color={p.soft}>Your connections stay. Log in again with your number and a new code.</T>
        <Button label="Log out" kind="danger" onPress={() => { setLogoutAsk(false); signOut(); }} />
        <Button label="Stay logged in" kind="secondary" onPress={() => setLogoutAsk(false)} />
      </Sheet>
    </View>
  );
}
