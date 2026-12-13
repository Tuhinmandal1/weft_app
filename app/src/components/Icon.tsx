import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';

const paths: Record<string, string> = {
  back: 'M15 4 7 12l8 8',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M4 12.5 9.5 18 20 6',
  chevron: 'M9 4l8 8-8 8',
  plus: 'M12 4v16M4 12h16',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM4 21c0-4.4 3.6-7 8-7s8 2.6 8 7',
  gear: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  link: 'M9.5 14.5a4 4 0 0 1 0-5.7l2.3-2.3a4 4 0 0 1 5.7 5.7l-1.2 1.2M14.5 9.5a4 4 0 0 1 0 5.7l-2.3 2.3a4 4 0 0 1-5.7-5.7l1.2-1.2',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  share: 'M12 15V3M7 8l5-5 5 5M5 13v8h14v-8',
  logout: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  scan: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M4 12h16',
  phone: 'M7 3h10v18H7zM11 18h2',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v6M12 7.5v.5',
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 22, color = '#000', stroke = 2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={paths[name]} stroke={color} strokeWidth={stroke} strokeLinecap="square" strokeLinejoin="miter" />
      {name === 'gear' && <Circle cx="12" cy="12" r="3.5" stroke={color} strokeWidth={stroke} />}
      {name === 'link' ? null : null}
      {name === 'phone' ? <Rect x="0" y="0" width="0" height="0" /> : null}
    </Svg>
  );
}
