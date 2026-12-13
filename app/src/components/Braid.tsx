import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { native, useTheme } from '../theme';

// Three strands that weave. Later strands are drawn over earlier ones, with a thin halo
// in the background colour, which gives the over-and-under look. The picture is one
// wavelength wider than needed and slides sideways on a loop.
export function Braid({
  width, height, amp, wave = 90, speed = 7000, thickness = 5, bg, still, flat = 0,
}: {
  width: number; height: number; amp?: number; wave?: number; speed?: number; thickness?: number; bg?: string; still?: boolean; flat?: number;
}) {
  const { p, prefs } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  const a = amp ?? height / 2 - thickness - 2;
  const halo = bg ?? p.ground;
  const stopped = still || prefs.reduceMotion;

  useEffect(() => {
    if (stopped) { x.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(x, { toValue: -wave, duration: speed, easing: Easing.linear, useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [stopped, wave, speed, x]);

  const paths = useMemo(() => {
    const total = width + wave * 2;
    return [0, 1, 2].map((k) => {
      const phase = (k * 2 * Math.PI) / 3;
      let d = '';
      for (let px = 0; px <= total; px += 4) {
        const t = (px / wave) * 2 * Math.PI;
        const envelope = 1 - flat; // flat > 0 calms the strands towards a straight line
        const y = height / 2 + Math.sin(t + phase) * a * envelope;
        d += (px === 0 ? 'M' : 'L') + px.toFixed(1) + ' ' + y.toFixed(1);
      }
      return d;
    });
  }, [width, height, wave, a, flat]);

  const colors = [p.a, p.b, p.c];
  return (
    <View style={{ width, height, overflow: 'hidden' }} pointerEvents="none">
      <Animated.View style={{ width: width + wave * 2, height, transform: [{ translateX: x }] }}>
        <Svg width={width + wave * 2} height={height}>
          {paths.map((d, i) => (
            <React.Fragment key={i}>
              <Path d={d} stroke={halo} strokeWidth={thickness + 5} fill="none" strokeLinejoin="round" />
              <Path d={d} stroke={colors[i]} strokeWidth={thickness} fill="none" strokeLinejoin="round" />
            </React.Fragment>
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
