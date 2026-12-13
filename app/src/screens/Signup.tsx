import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '../components/Screen';
import { ServerSheet } from '../components/ServerSheet';
import { Button, Field, Reveal, T } from '../components/ui';
import { api, ApiError } from '../api';
import { useNav } from '../nav';
import { useTheme } from '../theme';
import { cleanPhoneInput } from '../util';

export const validPhone = (s: string) => /^[6-9]\d{9}$/.test(s);

export default function Signup() {
  const nav = useNav();
  const { p } = useTheme();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [errName, setErrName] = useState<string | null>(null);
  const [errPhone, setErrPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exists, setExists] = useState(false);
  const [offline, setOffline] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);

  const go = async () => {
    const n = name.replace(/\s+/g, ' ').trim();
    const badName = n.length < 2 ? 'Enter your name.' : null;
    const badPhone = validPhone(phone) ? null : 'Enter a 10-digit mobile number.';
    setErrName(badName); setErrPhone(badPhone); setExists(false); setOffline(false);
    if (badName || badPhone) return;
    setBusy(true);
    try {
      const r = await api.requestOtp({ mode: 'signup', name: n, phone });
      nav.push('otp', { mode: 'signup', phone, name: n, devCode: r.devCode, resendIn: r.resendIn });
    } catch (e) {
      const err = e as ApiError;
      setErrPhone(err.message);
      setExists(err.code === 'account_exists');
      setOffline(err.code === 'offline');
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen onBack={nav.pop} bottom={<Button label="Send code" loading={busy} onPress={go} />}>
        <View style={{ gap: 26, paddingTop: 18 }}>
          <Reveal>
            <T kind="display" style={{ fontSize: 34, lineHeight: 37 }}>Create your{'\n'}account</T>
            <T kind="body" color={p.soft} style={{ marginTop: 10 }}>We will text a 6-digit code to confirm it is your number.</T>
          </Reveal>
          <Reveal delay={120}>
            <Field label="Your name" value={name} onChangeText={(s) => { setName(s); setErrName(null); }} error={errName} placeholder="Asha Rao" autoCapitalize="words" autoComplete="name" textContentType="name" maxLength={40} returnKeyType="next" />
          </Reveal>
          <Reveal delay={220}>
            <Field label="Mobile number" value={phone} onChangeText={(s) => { setPhone(cleanPhoneInput(s)); setErrPhone(null); setExists(false); setOffline(false); }} error={errPhone} prefix="+91" placeholder="98765 43210" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={20} onSubmitEditing={go} />
          </Reveal>
          {exists && <Button label="Log in instead" kind="secondary" onPress={() => nav.replace('login')} />}
          {offline && <Button label="Change server address" kind="secondary" onPress={() => setServerOpen(true)} />}
        </View>
      </Screen>
      <ServerSheet open={serverOpen} onClose={() => { setServerOpen(false); setErrPhone(null); setOffline(false); }} />
    </View>
  );
}
