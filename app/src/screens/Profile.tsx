import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Screen } from '../components/Screen';
import { Icon } from '../components/Icon';
import { Avatar, Button, Field, Reveal, Row, Sheet, T, useToast } from '../components/ui';
import { api, ApiError } from '../api';
import { useNav } from '../nav';
import { useSession } from '../session';
import { useTheme } from '../theme';
import { fmtDate, prettyPhone } from '../util';

export default function Profile() {
  const { p } = useTheme();
  const nav = useNav();
  const toast = useToast();
  const { user, setUser, connections, deviceName } = useSession();
  const [name, setName] = useState(user?.name ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [uploading, setUploading] = useState(false);

  const uploadUri = useCallback(async (uri: string) => {
    setUploading(true);
    try {
      const small = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 512 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
      if (!small.base64) throw new Error('no data');
      const r = await api.setPhoto(small.base64);
      setUser(r.user);
      toast('Profile picture updated');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not use that picture. Try another one.', 'error');
    } finally { setUploading(false); }
  }, [setUser, toast]);

  useEffect(() => {
    ImagePicker.getPendingResultAsync().then((res) => {
      if (res && 'assets' in res && !res.canceled && res.assets?.[0]?.uri) {
        uploadUri(res.assets[0].uri);
      }
    }).catch(() => {});
  }, [uploadUri]);

  if (!user) return null;
  const changed = name.replace(/\s+/g, ' ').trim() !== user.name;

  const save = async () => {
    const n = name.replace(/\s+/g, ' ').trim();
    if (n.length < 2) { setErr('Enter your name.'); return; }
    setSaving(true);
    try { const r = await api.rename(n); setUser(r.user); setName(r.user.name); toast('Name saved'); }
    catch (e) { setErr((e as ApiError).message); } finally { setSaving(false); }
  };

  const pick = async () => {
    setSheet(false);
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      await uploadUri(res.assets[0].uri);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not open gallery. Check photo permission in Settings.', 'error');
    }
  };

  const remove = async () => {
    setSheet(false);
    try { const r = await api.removePhoto(); setUser(r.user); toast('Picture removed'); } catch (e) { toast((e as ApiError).message, 'error'); }
  };

  return (
    <Screen onBack={nav.pop} title="Profile">
      <View style={{ gap: 28, paddingTop: 14 }}>
        <Reveal style={{ alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel="Change profile picture">
            <View style={{ opacity: uploading ? 0.5 : 1 }}>
              <Avatar name={user.name} url={user.photoUrl} size={128} ring />
            </View>
            <View style={{ position: 'absolute', right: -4, bottom: -4, width: 42, height: 42, backgroundColor: p.lime, borderWidth: 2, borderColor: p.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera" size={20} color={p.ink} />
            </View>
          </Pressable>
          <T kind="small" color={p.soft}>{uploading ? 'Uploading…' : 'Tap the picture to change it'}</T>
        </Reveal>

        <Reveal delay={100} style={{ gap: 14 }}>
          <Field label="Name" value={name} onChangeText={(s) => { setName(s); setErr(null); }} error={err} maxLength={40} autoCapitalize="words" />
          {changed ? <Button label="Save name" loading={saving} onPress={save} /> : null}
        </Reveal>

        <Reveal delay={200}>
          <View style={{ backgroundColor: p.panel, borderWidth: 2, borderColor: p.ink, paddingHorizontal: 16 }}>
            <Row icon="phone" label="Mobile" value={prettyPhone(user.phone)} />
            <Row icon="phone" label="This phone" value={deviceName} />
            <Row icon="link" label="Connected phones" value={String(connections.length)} />
            <Row icon="clock" label="Member since" value={fmtDate(user.createdAt)} last />
          </View>
        </Reveal>
      </View>

      <Sheet open={sheet} onClose={() => setSheet(false)}>
        <T kind="title">Profile picture</T>
        <Button label="Choose from gallery" icon="camera" onPress={pick} />
        {user.photoUrl ? <Button label="Remove picture" kind="secondary" icon="trash" onPress={remove} /> : null}
        <Button label="Cancel" kind="ghost" onPress={() => setSheet(false)} />
      </Sheet>
    </Screen>
  );
}
