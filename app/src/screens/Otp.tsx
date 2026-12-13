import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '../components/Screen';
import { Button, CodeInput, Reveal, T, useToast } from '../components/ui';
import { api, ApiError } from '../api';
import { useNav } from '../nav';
import { useSession } from '../session';
import { fonts, useTheme } from '../theme';

const pretty = (ph: string) => `+91 ${ph.slice(0, 5)} ${ph.slice(5)}`;

export default function Otp({ mode, phone, name, devCode, resendIn = 30 }: { mode: 'signup' | 'login'; phone: string; name?: string; devCode?: string; resendIn?: number }) {
  const nav = useNav();
  const { p, buzz } = useTheme();
  const toast = useToast();
  const { signIn } = useSession();
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [errTick, setErrTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(resendIn);
  const [dev, setDev] = useState(devCode);
  const done = useRef(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (c: string) => {
    if (busy || done.current) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.verify(phone, c);
      done.current = true;
      await signIn(r, mode === 'signup');
    } catch (e) {
      const x = e as ApiError;
      buzz('error');
      setErr(x.message); setErrTick((n) => n + 1);
      setTimeout(() => setCode(''), 450);
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      const r = await api.requestOtp(mode === 'signup' ? { mode, phone, name } : { mode, phone });
      setWait(r.resendIn); setDev(r.devCode); setErr(null); setCode('');
      toast('New code sent');
    } catch (e) { toast((e as ApiError).message, 'error'); }
  };

  return (
    <Screen onBack={nav.pop} bottom={<Button label={mode === 'signup' ? 'Verify and create account' : 'Verify and log in'} loading={busy} disabled={code.length < 6} onPress={() => verify(code)} />}>
      <View style={{ gap: 26, paddingTop: 18 }}>
        <Reveal>
          <T kind="display" style={{ fontSize: 34, lineHeight: 37 }}>Enter the{'\n'}6-digit code</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 10, gap: 6 }}>
            <T kind="body" color={p.soft}>Sent to</T>
            <T kind="mono" style={{ fontFamily: fonts.monoBold, fontSize: 14 }}>{pretty(phone)}</T>
            <Pressable onPress={nav.pop} accessibilityRole="button" hitSlop={10}>
              <T kind="small" color={p.a} style={{ textDecorationLine: 'underline', fontFamily: fonts.bold }}>Change</T>
            </Pressable>
          </View>
        </Reveal>
        <Reveal delay={140} style={{ gap: 12 }}>
          <CodeInput value={code} onChange={(v) => { setCode(v); setErr(null); }} onComplete={verify} error={!!err && errTick > 0 && code.length === 6 ? true : !!err} autoFocus disabled={busy} />
          <View style={{ minHeight: 20 }}>{err ? <T kind="small" color={p.danger}>{err}</T> : null}</View>
        </Reveal>
        {dev ? (
          <Reveal delay={240}>
            <Pressable onPress={() => { setCode(dev); verify(dev); }} accessibilityRole="button" style={{ borderWidth: 2, borderColor: p.ink, borderStyle: 'dashed', padding: 14, gap: 4, backgroundColor: p.panel }}>
              <T kind="label" color={p.b}>Test mode</T>
              <T kind="small" color={p.soft}>No SMS service is connected, so the code is shown here. Tap to fill it in: <T kind="small" style={{ fontFamily: fonts.monoBold }}>{dev}</T></T>
            </Pressable>
          </Reveal>
        ) : null}
        <Reveal delay={320}>
          {wait > 0 ? (
            <T kind="small" color={p.soft}>You can ask for a new code in {wait}s</T>
          ) : (
            <Pressable onPress={resend} accessibilityRole="button" hitSlop={10}>
              <T kind="body" color={p.a} style={{ fontFamily: fonts.bold, textDecorationLine: 'underline' }}>Send a new code</T>
            </Pressable>
          )}
        </Reveal>
      </View>
    </Screen>
  );
}
