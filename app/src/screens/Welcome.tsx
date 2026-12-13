import React, { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { Braid } from '../components/Braid';
import { Screen } from '../components/Screen';
import { ServerSheet } from '../components/ServerSheet';
import { Button, Reveal, T } from '../components/ui';
import { isLocalhostUrl, useApiUrl } from '../api';
import { useNav } from '../nav';
import { fonts, useTheme } from '../theme';

export default function Welcome() {
  const { p } = useTheme();
  const nav = useNav();
  const { width } = useWindowDimensions();
  const apiUrl = useApiUrl();
  const [serverOpen, setServerOpen] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <Screen
        style={{ justifyContent: 'center' }}
        bottom={
          <Reveal delay={700} y={24} style={{ gap: 14 }}>
            <Button label="Create account" onPress={() => nav.push('signup')} />
            <Button label="I already have an account" kind="secondary" onPress={() => nav.push('login')} />
          </Reveal>
        }
      >
        <View style={{ flex: 1, justifyContent: 'center', gap: 28, paddingVertical: 16 }}>
          <Reveal delay={100}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 14, height: 14, backgroundColor: p.lime, borderWidth: 2, borderColor: p.ink }} />
              <T kind="label" color={p.ink} style={{ fontSize: 13 }}>Weft</T>
            </View>
          </Reveal>
          <Reveal delay={250} y={0} style={{ marginHorizontal: -20 }}>
            <Braid width={width} height={110} wave={120} thickness={7} />
          </Reveal>
          <Reveal delay={400}>
            <T kind="display">Your phones,{'\n'}in step.</T>
          </Reveal>
          <Reveal delay={550}>
            <T kind="body" color={p.soft} style={{ maxWidth: 320 }}>
              Link your phones in under a minute. What you change on one shows up on the others, even after a day without signal.
            </T>
          </Reveal>
          {isLocalhostUrl(apiUrl) ? (
            <Reveal delay={650}>
              <Pressable onPress={() => setServerOpen(true)} accessibilityRole="button" style={{ alignSelf: 'flex-start', borderWidth: 2, borderColor: p.b, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: p.panel }}>
                <T kind="small" color={p.b} style={{ fontFamily: fonts.semi }}>No server set · Tap to enter server URL</T>
              </Pressable>
            </Reveal>
          ) : null}
        </View>
      </Screen>
      <ServerSheet open={serverOpen} onClose={() => setServerOpen(false)} />
    </View>
  );
}
