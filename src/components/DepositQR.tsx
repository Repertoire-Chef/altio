import QRCode from 'qrcode';
import { useMemo } from 'react';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts } from '@/theme';

/** Grid unit: each module is a 5×5 dot on a 6-unit pitch (Add-Money.dc.html). */
const PITCH = 6;
const DOT = 5;
/** Finder squares are 7 modules wide and drawn as rounded shapes instead of dots. */
const FINDER = 7;

type Props = { value: string; size?: number; label?: string };

/**
 * Deposit QR in the design's style: separated dots, rounded finder squares and a "$" badge in the
 * centre. Error correction H keeps it scannable with the centre covered; a Solana address gives a
 * 37×37 grid, the same as the design.
 */
export function DepositQR({ value, size = 168, label = 'QR code of your deposit address' }: Props) {
  const { n, dots } = useMemo(() => {
    const m = QRCode.create(value, { errorCorrectionLevel: 'H' }).modules;
    const inFinder = (r: number, c: number) =>
      (r < FINDER && c < FINDER) || (r < FINDER && c >= m.size - FINDER) || (r >= m.size - FINDER && c < FINDER);
    let d = '';
    for (let r = 0; r < m.size; r++)
      for (let c = 0; c < m.size; c++)
        if (m.get(r, c) && !inFinder(r, c)) d += `M${c * PITCH} ${r * PITCH}h${DOT}v${DOT}h-${DOT}z`;
    return { n: m.size, dots: d };
  }, [value]);

  const box = n * PITCH;
  const far = box - FINDER * PITCH;
  const mid = box / 2;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} role="img" aria-label={label}>
      <Path d={dots} fill={colors.ink} />
      {[
        [0, 0],
        [far, 0],
        [0, far],
      ].map(([x, y]) => (
        <Finder key={`${x}-${y}`} x={x} y={y} />
      ))}
      {/* Centre badge */}
      <Rect x={mid - 26} y={mid - 26} width={52} height={52} rx={14} fill={colors.card} />
      <Circle cx={mid} cy={mid} r={20} fill={colors.ink} />
      <SvgText x={mid} y={mid + 8} textAnchor="middle" fontFamily={fonts.tight600} fontSize={22} fill={colors.white}>
        $
      </SvgText>
    </Svg>
  );
}

function Finder({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Rect x={x + 3} y={y + 3} width={36} height={36} rx={9} fill="none" stroke={colors.ink} strokeWidth={6} />
      <Rect x={x + 12} y={y + 12} width={18} height={18} rx={6} fill={colors.ink} />
    </>
  );
}
