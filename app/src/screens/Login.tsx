import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '../components/Screen';
import { ServerSheet } from '../components/ServerSheet';
import { Button, Field, Reveal, T } from '../components/ui';
import { api, ApiError } from '../api';
import { useNav } from '../nav';
import { useTheme } from '../theme';
import { cleanPhoneInput } from '../util';
import { validPhone } from './Signup';

export default function Login() {
  const nav = useNav();
  const { p } = useTheme();
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);

  const go = async () => {
    if (!validPhone(phone)) { setErr('Enter a 10-digit mobile number.'); return; }
    setBusy(true); setMissing(false); setOffline(false);
    try {
      const r = await api.requestOtp({ mode: 'login', phone });
      nav.push('otp', { mode: 'login', phone, devCode: r.devCode, resendIn: r.resendIn });
    } catch (e) {
      const x = e as ApiError;
      setErr(x.message); setMissing(x.code === 'no_account'); setOffline(x.code === 'offline');
    } finally { setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen onBack={nav.pop} bottom={<Button label="Send code" loading={busy} onPress={go} />}>
        <View style={{ gap: 26, paddingTop: 18 }}>
          <Reveal>
            <T kind="display" style={{ fontSize: 34, lineHeight: 37 }}>Welcome{'\n'}back</T>
            <T kind="body" color={p.soft} style={{ marginTop: 10 }}>Enter your number. We will text you a code, so there is no password to remember.</T>
          </Reveal>
          <Reveal delay={120}>
            <Field label="Mobile number" value={phone} onChangeText={(s) => { setPhone(cleanPhoneInput(s)); setErr(null); setMissing(false); setOffline(false); }} error={err} prefix="+91" placeholder="98765 43210" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" maxLength={20} autoFocus onSubmitEditing={go} />
          </Reveal>
          {missing && <Button label="Create an account" kind="secondary" onPress={() => nav.replace('signup')} />}
          {offline && <Button label="Change server address" kind="secondary" onPress={() => setServerOpen(true)} />}
        </View>
      </Screen>
      <ServerSheet open={serverOpen} onClose={() => { setServerOpen(false); setErr(null); setOffline(false); }} />
    </View>
  );
}
