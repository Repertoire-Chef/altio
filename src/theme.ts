/**
 * Design tokens from design/DESIGN.md §2 and §7.
 * Every colour, type style, radius, spacing value and motion curve lives here.
 * Screens must not hard-code hex values.
 */
import { Easing } from 'react-native-reanimated';

export const colors = {
  ink: '#0B0B0C',
  paper: '#F4F3F0',
  card: '#FFFFFF',
  ink2: '#3A3A3D',
  ink3: '#5E5E62',
  ink4: '#8A8985',
  ink5: '#B9B8B4',
  line: '#EFEDE8',
  line2: '#E2E0DB',
  line2Strong: '#DAD8D2',
  line2Stronger: '#D4D2CC',
  stone: '#E6E4DF',
  pressed: '#26262A',
  white: '#FFFFFF',
  up: '#2E7D4F',
  // Risk markers, "D · day to night" (DESIGN.md §2): an 8pt dot with a 1pt white ring.
  riskLow: '#7FB2E0',
  riskMid: '#E8C29A',
  riskMidHigh: '#D98A6A',
  riskHigh: '#3B2F6B',
  riskRing: 'rgba(255,255,255,0.7)',
  /** "Short $25", loop room warning (not a risk marker). */
  alert: '#C2541C',
  paleSky: '#DCE8F5',
  paleSkyText: '#1F4F86',
  skyFallback: '#DCE3EA',
  skyFallbackNight: '#1B2030',
  scrim: 'rgba(0,0,0,0.4)',
  // Sign-in screens (Main, Email, Code)
  bodyMuted: '#4A4A4E',
  caption: '#67666A',
  outline: '#CFCDC7',
  placeholder: '#8E8D89',
  disabledBg: '#DEDCD6',
  disabledText: '#6B6A66',
  glass: 'rgba(255,255,255,0.6)',
  chip: 'rgba(255,255,255,0.85)',
  paperClear: 'rgba(244,243,240,0)',
  paperHaze: 'rgba(244,243,240,0.85)',
  // Home, Activity, Add money
  frost: 'rgba(255,255,255,0.9)',
  tagOnDark: 'rgba(0,0,0,0.35)',
  // Funds, fund groups, fund pages
  chipStrong: 'rgba(255,255,255,0.88)',
  glassOnDark: 'rgba(255,255,255,0.16)',
  nightMuted: '#C9C9D0',
  noteOnDark: '#D9D8D4',
  ember: '#F08A5D',
  segBg: '#E9E7E1',
  // After investing (Hold-*, DESIGN.md §6.7)
  /** A loss in "You put in $X · −$Y"; and "Missed · …" in the fund page's activity. */
  down: '#B5532A',
  chartLine: '#3F86C8',
  /** Unread dot on Alerts rows and the Home bell (§6.11). */
  unread: '#3F86C8',
  chartFill: '#7FB2E0',
  chartHalo: 'rgba(63,134,200,0.18)',
  /** A range in the chart's tray that the history is too short for. */
  segOff: '#BDBBB6',
  barInvested: '#D8D6D0',
  shadow: 'rgba(11,11,12,0.35)',
  // Keypad, sheets, results
  // Tap feedback (DESIGN.md §7.6)
  keyPressed: '#E6E4DF',
  iconPressed: '#E6E4DF',
  rowPressed: '#EFEDE8',
  outlinePressed: '#F9F8F6',
  // Sign-in feedback (DESIGN.md §7.5)
  fieldLocked: '#ECEAE5',
  fieldLockedText: '#6B6A66',
  error: '#C2541C',
  noteSoft: 'rgba(255,255,255,0.75)',
  spinnerTrackLight: 'rgba(255,255,255,0.3)',
  spinnerTrackDark: 'rgba(11,11,12,0.15)',
  scrimSheet: 'rgba(11,11,12,0.35)',
  // Manage Auto invest (DESIGN.md §6.9)
  manageSkyTop: '#D6E6F5',
  manageSkyMid: '#EEF3F7',
  /** "Last payment missed" / "Low cash for Monday". */
  alertSoft: '#FBEDE5',
  stopBorder: '#E8C9B8',
} as const;

/** Font family names as registered by @expo-google-fonts in app/_layout. */
export const fonts = {
  inter400: 'Inter_400Regular',
  inter500: 'Inter_500Medium',
  inter600: 'Inter_600SemiBold',
  tight500: 'InterTight_500Medium',
  tight600: 'InterTight_600SemiBold',
  mono500: 'JetBrainsMono_500Medium',
} as const;

/** letter-spacing in em → points for a given font size. */
const em = (value: number, size: number) => value * size;

export const type = {
  balance: { fontFamily: fonts.tight500, fontSize: 48, letterSpacing: em(-0.045, 48) },
  screenTitle: { fontFamily: fonts.tight500, fontSize: 40, letterSpacing: em(-0.035, 40), lineHeight: 40 },
  heading: { fontFamily: fonts.tight500, fontSize: 21, letterSpacing: em(-0.02, 21) },
  rowTitle: { fontFamily: fonts.inter500, fontSize: 15 },
  body: { fontFamily: fonts.inter400, fontSize: 14 },
  bodyStrong: { fontFamily: fonts.inter600, fontSize: 14 },
  caption: { fontFamily: fonts.inter400, fontSize: 12 },
  label: { fontFamily: fonts.mono500, fontSize: 11, letterSpacing: em(0.06, 11) },
  metric: { fontFamily: fonts.mono500, fontSize: 13 },
  /** Value on an investment row (Invested tab, Home "Your investments"). */
  rowValue: { fontFamily: fonts.mono500, fontSize: 14 },
  navLabel: { fontFamily: fonts.inter600, fontSize: 14 },
  hero: { fontFamily: fonts.tight500, fontSize: 44, lineHeight: 45, letterSpacing: em(-0.035, 44) },
  title: { fontFamily: fonts.tight500, fontSize: 34, lineHeight: 36, letterSpacing: em(-0.03, 34) },
  brand: { fontFamily: fonts.tight600, fontSize: 19, letterSpacing: em(-0.02, 19) },
  lead: { fontFamily: fonts.inter400, fontSize: 15, lineHeight: 22 },
  button: { fontFamily: fonts.inter500, fontSize: 16 },
  buttonSm: { fontFamily: fonts.inter500, fontSize: 15 },
  input: { fontFamily: fonts.inter400, fontSize: 16 },
  fieldLabel: { fontFamily: fonts.inter500, fontSize: 13 },
  small: { fontFamily: fonts.inter400, fontSize: 13 },
  smallStrong: { fontFamily: fonts.inter500, fontSize: 13 },
  chip: { fontFamily: fonts.inter500, fontSize: 12 },
  legal: { fontFamily: fonts.inter400, fontSize: 12, lineHeight: 18 },
  digit: { fontFamily: fonts.tight500, fontSize: 24, fontVariant: ['tabular-nums'] },
  // Home, Activity, Add money
  name: { fontFamily: fonts.tight500, fontSize: 20, letterSpacing: em(-0.02, 20) },
  total: { fontFamily: fonts.tight500, fontSize: 46, lineHeight: 46, letterSpacing: em(-0.04, 46) },
  totalSlim: { fontFamily: fonts.tight500, fontSize: 20, lineHeight: 22, letterSpacing: em(-0.02, 20) },
  cardMoney: { fontFamily: fonts.tight500, fontSize: 22, letterSpacing: em(-0.02, 22) },
  pageTitle: { fontFamily: fonts.tight500, fontSize: 28, lineHeight: 28, letterSpacing: em(-0.03, 28) },
  welcomeTitle: { fontFamily: fonts.tight500, fontSize: 36, lineHeight: 38, letterSpacing: em(-0.035, 36) },
  groupTitle: { fontFamily: fonts.tight500, fontSize: 24, letterSpacing: em(-0.03, 24) },
  featureTitle: { fontFamily: fonts.tight500, fontSize: 26, lineHeight: 26, letterSpacing: em(-0.03, 26) },
  dateDay: { fontFamily: fonts.tight500, fontSize: 19, lineHeight: 21 },
  dateDow: { fontFamily: fonts.inter600, fontSize: 10 },
  sub: { fontFamily: fonts.inter400, fontSize: 12 },
  subStrong: { fontFamily: fonts.inter500, fontSize: 12 },
  rowTitle14: { fontFamily: fonts.inter500, fontSize: 14 },
  itemTitle: { fontFamily: fonts.inter600, fontSize: 15 },
  noticeTitle: { fontFamily: fonts.inter600, fontSize: 14 },
  badge: { fontFamily: fonts.inter600, fontSize: 11 },
  chipLabel: { fontFamily: fonts.inter500, fontSize: 13 },
  slimLabel: { fontFamily: fonts.inter500, fontSize: 11 },
  address: { fontFamily: fonts.mono500, fontSize: 13, lineHeight: 20, letterSpacing: em(0.01, 13) },
  toast: { fontFamily: fonts.inter500, fontSize: 14 },
  numeral: { fontFamily: fonts.mono500, fontSize: 12 },
  // Funds, fund groups, fund pages
  tabTitle: { fontFamily: fonts.tight500, fontSize: 34, lineHeight: 34, letterSpacing: em(-0.03, 34) },
  segment: { fontFamily: fonts.inter500, fontSize: 14 },
  segmentOn: { fontFamily: fonts.inter600, fontSize: 14 },
  collectionTitle: { fontFamily: fonts.tight500, fontSize: 30, lineHeight: 30, letterSpacing: em(-0.03, 30) },
  sipsTotal: { fontFamily: fonts.tight500, fontSize: 34, lineHeight: 34, letterSpacing: em(-0.035, 34) },
  slimTitle: { fontFamily: fonts.tight500, fontSize: 19, lineHeight: 21, letterSpacing: em(-0.02, 19) },
  sectionTitle: { fontFamily: fonts.tight500, fontSize: 22, letterSpacing: em(-0.02, 22) },
  statValue: { fontFamily: fonts.tight500, fontSize: 17, letterSpacing: em(-0.01, 17) },
  statKey: { fontFamily: fonts.inter500, fontSize: 11 },
  estimate: { fontFamily: fonts.tight500, fontSize: 38, lineHeight: 40, letterSpacing: em(-0.035, 38), fontVariant: ['tabular-nums'] },
  sipValue: { fontFamily: fonts.tight500, fontSize: 42, lineHeight: 42, letterSpacing: em(-0.035, 42) },
  tileValue: { fontFamily: fonts.tight500, fontSize: 15 },
  axis: { fontFamily: fonts.inter400, fontSize: 11 },
  /** $0 / $1.5K / $3K on the estimate chart's y-axis. */
  axisValue: { fontFamily: fonts.mono500, fontSize: 10 },
  sampleTag: { fontFamily: fonts.mono500, fontSize: 10, letterSpacing: em(0.06, 10) },
  note: { fontFamily: fonts.inter400, fontSize: 13, lineHeight: 19.5 },
  footnote: { fontFamily: fonts.inter400, fontSize: 12, lineHeight: 18 },
  monoLetter: { fontFamily: fonts.tight600, fontSize: 15 },
  // Start a SIP / Withdraw
  amount: { fontFamily: fonts.tight500, fontSize: 64, lineHeight: 67, letterSpacing: em(-0.04, 64) },
  key: { fontFamily: fonts.tight500, fontSize: 26 },
  sheetTitle: { fontFamily: fonts.tight500, fontSize: 24, letterSpacing: em(-0.02, 24) },
  /** "Pause Auto invest?", "Stop Auto invest?" */
  /** Permission sheet "Get payment alerts?" (§6.11). */
  permissionTitle: { fontFamily: fonts.tight500, fontSize: 28, letterSpacing: em(-0.03, 28) },
  confirmTitle: { fontFamily: fonts.tight500, fontSize: 26, letterSpacing: em(-0.03, 26) },
  /** Manage: "$10" and " / week". */
  manageAmount: { fontFamily: fonts.tight500, fontSize: 48, lineHeight: 48, letterSpacing: em(-0.04, 48) },
  manageUnit: { fontFamily: fonts.tight500, fontSize: 22, letterSpacing: em(-0.02, 22) },
  option: { fontFamily: fonts.inter500, fontSize: 16 },
  reviewTitle: { fontFamily: fonts.tight500, fontSize: 30, letterSpacing: em(-0.03, 30) },
  resultTitle: { fontFamily: fonts.tight500, fontSize: 40, lineHeight: 40, letterSpacing: em(-0.035, 40) },
  waitTitle: { fontFamily: fonts.tight500, fontSize: 36, lineHeight: 37, letterSpacing: em(-0.035, 36) },
  resultBody: { fontFamily: fonts.inter400, fontSize: 15, lineHeight: 22 },
  calDay: { fontFamily: fonts.inter500, fontSize: 14, fontVariant: ['tabular-nums'] },
  calDayOn: { fontFamily: fonts.inter600, fontSize: 14, fontVariant: ['tabular-nums'] },
} as const;

export const radii = {
  /** Grain tile behind an alert's icon (48px row tile; 72px empty-state tile). */
  alertTile: 16,
  alertTileLg: 22,
  card: 22,
  skyCard: 26,
  skyHeader: 32,
  sheet: 28,
  ghost: 7,
  field: 16,
  digit: 14,
  notice: 20,
  tile: 18,
  dateTile: 14,
  qr: 24,
  schedule: 16,
  bar: 5,
  swatch: 3,
  sheetTop: 32,
  result: 36,
  key: 14,
  calDay: 12,
  pill: 999,
} as const;

export const spacing = {
  screenX: 24,
  section: 22,
  sectionTight: 18,
  /** Distance of every bottom button and the nav pill from the bottom edge. */
  bottom: 30,
  /** Scroll content padding so the last item clears the nav pill. */
  navClearance: 140,
  /** Sign-in screens: content padding from the top / bottom screen edge. */
  authTop: 60,
  authBottom: 36,
} as const;

export const sizes = {
  alertTile: 48,
  alertTileLg: 72,
  permissionTile: 56,
  /** Empty-state Turn on button (Alerts-Off). */
  buttonCompact: 48,
  switchW: 52,
  switchH: 32,
  switchKnob: 26,
  unreadDot: 8,
  button: 56,
  iconButton: 44,
  field: 56,
  digitW: 48,
  digitH: 60,
  buttonMd: 52,
  buttonSm: 36,
  chip: 36,
  tile: 52,
  avatar: 40,
  /** Height of the pinned sky strip once a collapsing header is stuck. */
  pinnedStrip: 108,
  key: 60,
  slide: 64,
  knob: 52,
  badge: 76,
} as const;

export const shadows = {
  navPill: '0 10px 30px rgba(11,11,12,0.25)',
  pinnedHeader: '0 8px 24px rgba(20,40,70,0.14)',
  focusRing: '0 0 0 4px rgba(11,11,12,0.08)',
  card: '0 8px 24px rgba(11,11,12,0.08)',
  qr: '0 10px 30px rgba(11,11,12,0.12)',
  badgeOk: '0 10px 30px rgba(20,50,90,0.25)',
  badgeFail: '0 10px 30px rgba(20,20,30,0.3)',
  chip: '0 1px 3px rgba(11,11,12,0.08)',
} as const;

/** Motion curves from DESIGN.md §7 (CSS cubic-béziers). */
export const easings = {
  stretch: Easing.bezier(0.3, 1.25, 0.4, 1),
  reveal: Easing.bezier(0.2, 0.7, 0.2, 1),
  pop: Easing.bezier(0.3, 1.4, 0.5, 1),
  easeIn: Easing.bezier(0.42, 0, 1, 1),
  easeOut: Easing.bezier(0, 0, 0.58, 1),
  easeInOut: Easing.bezier(0.42, 0, 0.58, 1),
  bounce: Easing.bezier(0.3, 1.6, 0.5, 1),
  standard: Easing.bezier(0.2, 0.8, 0.2, 1),
  /** CSS `ease`, used where the design only says "transition: … .3s". */
  css: Easing.bezier(0.25, 0.1, 0.25, 1),
} as const;

export const durations = {
  stretch: 500,
  stretchLag: 120,
  label: 420,
  labelFade: 250,
  tabColor: 300,
  bounce: 450,
  navHide: 450,
  fadeUp: 350,
  pressIn: 80,
  pressOut: 180,
  swap: 350,
  sheet: 350,
} as const;

export const nav = {
  height: 64,
  padding: 8,
  gap: 4,
  tab: 48,
  icon: 22,
  iconGap: 8,
  tabPadInactive: 13,
  tabPadActive: 16,
  hideOffset: 120,
  hideThreshold: 6,
  hideAfterY: 80,
} as const;

export const theme = { colors, fonts, type, radii, spacing, sizes, shadows, easings, durations, nav } as const;
export default theme;
