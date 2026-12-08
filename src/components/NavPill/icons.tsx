import Svg, { Circle, Path } from 'react-native-svg';

import { nav } from '@/theme';

type IconProps = { color: string };

const common = {
  width: nav.icon,
  height: nav.icon,
  viewBox: '0 0 24 24',
  fill: 'none',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

// Paths copied from design/screens/Nav-Motion.dc.html.
export function HomeIcon({ color }: IconProps) {
  return (
    <Svg {...common} stroke={color}>
      <Path d="M3.5 10.5L12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z" />
    </Svg>
  );
}

export function ExploreIcon({ color }: IconProps) {
  return (
    <Svg {...common} stroke={color}>
      <Circle cx={12} cy={12} r={9} />
      <Path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </Svg>
  );
}

export function TradeIcon({ color }: IconProps) {
  return (
    <Svg {...common} stroke={color}>
      <Path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4" />
    </Svg>
  );
}

export function FundsIcon({ color }: IconProps) {
  return (
    <Svg {...common} stroke={color}>
      <Path d="M12 3l9 5-9 5-9-5z" />
      <Path d="M3 13l9 5 9-5" />
    </Svg>
  );
}

export function PortfolioIcon({ color }: IconProps) {
  return (
    <Svg {...common} stroke={color}>
      <Path d="M21 12a9 9 0 1 1-9-9v9z" />
      <Path d="M15 3.5a9 9 0 0 1 5.5 5.5H15z" />
    </Svg>
  );
}
