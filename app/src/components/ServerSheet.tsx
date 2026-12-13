import React, { useEffect, useState } from 'react';
import { ApiError, checkHealth, DEFAULT_API_URL, isLocalhostUrl, setApiUrl, useApiUrl } from '../api';
import { useTheme } from '../theme';
import { Button, Field, Sheet, T, useToast } from './ui';

export function ServerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { p } = useTheme();
  const toast = useToast();
  const current = useApiUrl();
  const [val, setVal] = useState(current);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setVal(isLocalhostUrl(current) ? '' : current);
      setErr(null);
    }
  }, [open, current]);

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await checkHealth(val);
      await setApiUrl(res.url);
      toast('Server connected');
      onClose();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    await setApiUrl(null);
    toast('Reset to default server');
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <T kind="title">Server address</T>
      <T kind="small" color={p.soft}>Enter your hosted Weft server URL (or your computer's Wi-Fi IP on the same network).</T>
      <Field
        label="Server URL"
        value={val}
        onChangeText={(s) => { setVal(s); setErr(null); }}
        error={err}
        placeholder="https://weft.example.com"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={save}
      />
      <Button label="Connect & save" loading={busy} onPress={save} />
      {current !== DEFAULT_API_URL ? (
        <Button label="Reset to default" kind="secondary" onPress={reset} />
      ) : null}
      <Button label="Cancel" kind="ghost" onPress={onClose} />
    </Sheet>
  );
}
