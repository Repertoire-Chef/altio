import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

/** Stroke icons copied from design/screens, keyed by name. */
const ICONS = {
  plus: ['M12 5v14M5 12h14'],
  arrowUp: ['M12 19V5M6 11l6-6 6 6'],
  arrowDown: ['M12 5v14M6 13l6 6 6-6'],
  repeat: ['M17 3l3 3-3 3', 'M4 12V9a3 3 0 0 1 3-3h13', 'M7 21l-3-3 3-3', 'M20 12v3a3 3 0 0 1-3 3H4'],
  list: ['M8 6h12M8 12h12M8 18h12', 'c:4,6,1', 'c:4,12,1', 'c:4,18,1'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
  profile: ['c:12,8.5,3.5', 'M5 20c1.2-3.4 4-5 7-5s5.8 1.6 7 5'],
  alertCircle: ['c:12,12,9', 'M12 7.5v5.5M12 16.5v.5'],
  /** Alerts tile for a missed payment (§6.11). */
  missed: ['c:12,12,8', 'M12 8v5M12 16v.5'],
  gauge: ['M4 17a8 8 0 1 1 16 0', 'M12 17l4-5'],
  chevronRight: ['M9 6l6 6-6 6'],
  autoInvest: ['M19 12a7 7 0 0 1-12 5', 'M5 12a7 7 0 0 1 12-5', 'M17 3v4h-4M7 21v-4h4'],
  pause: ['M9 6v12M15 6v12'],
  play: ['M8 5l11 7-11 7z'],
  edit: ['M4 20h4L19 9l-4-4L4 16z'],
  chevronLeft: ['M15 6l-6 6 6 6'],
  trendUp: ['M4 17l5-5 4 3 7-8', 'M15 7h5v5'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  copy: ['r:9,9,11,11,2.5', 'M5 15V6a2 2 0 0 1 2-2h8'],
  share: ['M12 15V3M7.5 7.5L12 3l4.5 4.5', 'M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7'],
  warning: ['M12 3.5L21.5 20h-19z', 'M12 10v4.5M12 17.2v.3'],
  wallet: ['r:3,6,18,13,2.5', 'M3 10h18', 'c:16.5,14.5,1.2'],
  backspace: ['M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z', 'M12 9l6 6M18 9l-6 6'],
  walletOut: ['M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4', 'M4 7.5V17a2 2 0 0 0 2 2h14v-5', 'M20 10h-4a2 2 0 0 0 0 4h4z'],
  external: ['M7 17L17 7M9 7h8v8'],
  chevronDown: ['M6 9l6 6 6-6'],
  arrowRight: ['M5 12h14M13 6l6 6-6 6'],
  back: ['M15 5l-7 7 7 7'],
  close: ['M7.5 7.5l9 9M16.5 7.5l-9 9'],
  triangle: ['M12 4l9 16H3z', 'M12 10v4M12 17v.5'],
  info: ['c:12,12,9', 'M12 11v5M12 8v.5'],
  minus: ['M5 12h14'],
  search: ['c:11,11,7', 'M20 20l-3.5-3.5'],
  calendar: ['r:4,5,16,15,2.5', 'M4 10h16M9 3v4M15 3v4'],
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.8 }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round">
      {ICONS[name].map((d, i) => {
        if (d.startsWith('c:')) {
          const [cx, cy, r] = d.slice(2).split(',').map(Number);
          return <Circle key={i} cx={cx} cy={cy} r={r} />;
        }
        if (d.startsWith('r:')) {
          const [x, y, w, h, rx] = d.slice(2).split(',').map(Number);
          return <Rect key={i} x={x} y={y} width={w} height={h} rx={rx} />;
        }
        return <Path key={i} d={d} />;
      })}
    </Svg>
  );
}
