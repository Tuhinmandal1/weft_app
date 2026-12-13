import React, { useState } from 'react';
import { View } from 'react-native';
import Constants from 'expo-constants';
import { Screen } from '../components/Screen';
import { ServerSheet } from '../components/ServerSheet';
import { Button, Reveal, Row, Segmented, Sheet, T, Toggle, useToast } from '../components/ui';
import { api, ApiError, useApiUrl } from '../api';
import { useNav } from '../nav';
import { useSession } from '../session';
import { fonts, useTheme } from '../theme';

function Block({ title, children, delay }: { title: string; children: React.ReactNode; delay: number }) {
  const { p } = useTheme();
  return (
    <Reveal delay={delay} style={{ gap: 10 }}>
      <T kind="label" color={p.soft}>{title}</T>
      <View style={{ backgroundColor: p.panel, borderWidth: 2, borderColor: p.ink, paddingHorizontal: 16, paddingVertical: 4 }}>{children}</View>
    </Reveal>
  );
}
const Line = ({ label, hint, control, last }: { label: string; hint?: string; control: React.ReactNode; last?: boolean }) => {
  const { p } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: last ? 0 : 1, borderBottomColor: p.line }}>
      <View style={{ flex: 1, gap: 3 }}>
        <T kind="body" style={{ fontFamily: fonts.semi }}>{label}</T>
        {hint ? <T kind="small" color={p.soft}>{hint}</T> : null}
      </View>
      {control}
    </View>
  );
};

export default function Settings() {
  const { p, prefs, setPrefs } = useTheme();
  const nav = useNav();
  const toast = useToast();
  const { signOut, forget } = useSession();
  const apiUrl = useApiUrl();
  const [ask, setAsk] = useState<null | 'logout' | 'delete'>(null);
  const [serverOpen, setServerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const del = async () => {
    setBusy(true);
    try { await api.deleteAccount(); await forget(); } catch (e) { toast((e as ApiError).message, 'error'); setBusy(false); }
  };

  return (
    <Screen onBack={nav.pop} title="Settings">
      <View style={{ gap: 24, paddingTop: 14 }}>
        <Block title="Look" delay={0}>
          <View style={{ paddingVertical: 14, gap: 12 }}>
            <T kind="body" style={{ fontFamily: fonts.semi }}>Appearance</T>
            <Segmented value={prefs.theme} onChange={(t) => setPrefs({ theme: t })} options={[{ key: 'system', label: 'Match phone' }, { key: 'light', label: 'Light' }, { key: 'dark', label: 'Dark' }]} />
          </View>
          <Line label="Reduce motion" hint="Calmer screens, no looping animation" control={<Toggle label="Reduce motion" value={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />} last />
        </Block>
        <Block title="Feel" delay={90}>
          <Line label="Vibration" hint="A small tap when you press buttons" control={<Toggle label="Vibration" value={prefs.haptics} onChange={(v) => setPrefs({ haptics: v })} />} last />
        </Block>
        <Block title="About" delay={180}>
          <Row label="Version" value={Constants.expoConfig?.version ?? '1.0.0'} />
          <Row label="Server" value={apiUrl.replace(/^https?:\/\//, '')} onPress={() => setServerOpen(true)} last />
        </Block>
        <Block title="Account" delay={270}>
          <Row icon="logout" label="Log out" onPress={() => setAsk('logout')} />
          <Row icon="trash" label="Delete account" danger onPress={() => setAsk('delete')} last />
        </Block>
      </View>

      <ServerSheet open={serverOpen} onClose={() => setServerOpen(false)} />

      <Sheet open={ask === 'logout'} onClose={() => setAsk(null)}>
        <T kind="title">Log out of Weft?</T>
        <T kind="body" color={p.soft}>Your connections stay. Log in again with your number and a new code.</T>
        <Button label="Log out" kind="danger" onPress={() => { setAsk(null); signOut(); }} />
        <Button label="Stay logged in" kind="secondary" onPress={() => setAsk(null)} />
      </Sheet>
      <Sheet open={ask === 'delete'} onClose={() => setAsk(null)}>
        <T kind="title">Delete your account?</T>
        <T kind="body" color={p.soft}>This removes your profile and every connection. It cannot be undone.</T>
        <Button label="Delete everything" kind="danger" loading={busy} onPress={del} />
        <Button label="Keep my account" kind="secondary" onPress={() => setAsk(null)} />
      </Sheet>
    </Screen>
  );
}
