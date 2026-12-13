import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon, type IconName } from '@/components/icons/Icon';
import { clouds, skies } from '@/constants/skies';
import { haptic } from '@/lib/haptics';
import { colors, easings, radii, shadows, sizes, type } from '@/theme';

export type ResultPhase = 'wait' | 'ok' | 'fail';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const linear = Easing.linear;

/** Cloud layers from the design: image, position and size in pt. */
const LAYERS = [
  { src: clouds.left, left: -120, top: -20, width: 630, height: 480 },
  { src: clouds.right, left: -120, top: 0, width: 630, height: 460 },
  { src: clouds.left, left: -100, top: -40, width: 600, height: 500 },
];

/**
 * Sky half of the result "fly-through" (DESIGN.md §7.3).
 * wait: fogged sky, three cloud layers stream at the viewer on a loop.
 * ok:   clouds burst, clear blue sky, black tick badge pops and the tick draws.
 * fail: same burst onto a grey overcast sky; X badge pops, then shakes.
 */
export function ResultSky({ phase, height = 430 }: { phase: ResultPhase; height?: number }) {
  // 0 = fogged, 1 = revealed
  const reveal = useSharedValue(0);
  useEffect(() => {
    if (phase === 'wait') reveal.set(0);
    else reveal.set(withTiming(1, { duration: 1600, easing: easings.reveal }));
  }, [phase, reveal]);

  const skyWrap = useAnimatedStyle(() => ({ transform: [{ scale: 1.3 - 0.3 * reveal.get() }] }));
  const sharp = useAnimatedStyle(() => ({ opacity: reveal.get() }));
  const fog = useAnimatedStyle(() => ({ opacity: 0.35 * (1 - reveal.get()) }));

  return (
    <View style={[styles.sky, { height }]}>
      <Animated.View style={[StyleSheet.absoluteFill, skyWrap]}>
        <Animated.View style={[StyleSheet.absoluteFill, sharp, phase === 'fail' && styles.overcast]}>
          <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '25%' }} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, fog]}>
          <Image
            source={skies.day}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={{ left: '50%', top: '25%' }}
            blurRadius={5}
          />
        </Animated.View>
      </Animated.View>
      {LAYERS.map((l, i) => (
        <Cloud key={i} index={i} phase={phase} layer={l} />
      ))}
      <View style={styles.badgeRow} pointerEvents="none">
        {phase === 'ok' ? <TickBadge /> : phase === 'fail' ? <FailBadge /> : null}
      </View>
    </View>
  );
}

function Cloud({ index, phase, layer }: { index: number; phase: ResultPhase; layer: (typeof LAYERS)[number] }) {
  const loop = useSharedValue(0); // 0..1 through one 3s stream
  const burst = useSharedValue(-1); // -1 = not bursting, 0..1 burst progress

  useEffect(() => {
    if (phase === 'wait') {
      burst.set(-1);
      loop.set(0);
      loop.set(withDelay(index * 1000, withRepeat(withTiming(1, { duration: 3000, easing: linear }), -1, false)));
      return;
    }
    cancelAnimation(loop);
    if (index < 2) {
      burst.set(0);
      burst.set(withDelay(index * 100, withTiming(1, { duration: index === 0 ? 900 : 1000, easing: easings.easeIn })));
    } else {
      burst.set(2); // third layer just disappears
    }
  }, [phase, index, loop, burst]);

  const style = useAnimatedStyle(() => {
    const b = burst.get();
    if (b >= 0) {
      if (b > 1) return { opacity: 0, transform: [{ scale: 1 }] };
      return { opacity: 0.9 * (1 - b), transform: [{ scale: 1.2 + 2 * b }] };
    }
    const p = loop.get();
    const opacity = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
    return { opacity, transform: [{ scale: 0.55 + 2.35 * p }] };
  });

  return (
    <Animated.Image
      source={layer.src}
      resizeMode="stretch"
      style={[
        styles.cloud,
        { left: layer.left, top: layer.top, width: layer.width, height: layer.height },
        style,
      ]}
    />
  );
}

function usePop(delay: number) {
  const s = useSharedValue(0);
  useEffect(() => {
    s.set(
      withDelay(
        delay,
        withSequence(
          withTiming(1.08, { duration: 420, easing: easings.pop }),
          withTiming(1, { duration: 180, easing: easings.pop }),
        ),
      ),
    );
  }, [s, delay]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
}

function TickBadge() {
  const pop = usePop(1200);
  const dash = useSharedValue(26);
  useEffect(() => {
    dash.set(withDelay(1600, withTiming(0, { duration: 450, easing: easings.easeOut })));
  }, [dash]);
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: dash.get() }));
  return (
    <Animated.View role="img" aria-label="Done" style={[styles.badge, styles.badgeOk, pop]}>
      <Svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={colors.white} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="26" animatedProps={tickProps} />
      </Svg>
    </Animated.View>
  );
}

function FailBadge() {
  const pop = usePop(1200);
  const x = useSharedValue(0);
  useEffect(() => {
    const step = (to: number) => withTiming(to, { duration: 90, easing: easings.easeInOut });
    x.set(withDelay(1750, withSequence(step(-7), step(6), step(-4), step(2), step(0))));
  }, [x]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View style={pop}>
      <Animated.View role="img" aria-label="Failed" style={[styles.badge, styles.badgeFail, shake]}>
        <Svg width={34} height={34} viewBox="0 0 24 24" fill="none" stroke={colors.ember} strokeWidth={2.6} strokeLinecap="round">
          <Path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** Fades content up 14pt after `delay` ms (result text). */
export function Rise({ delay, children }: { delay: number; children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 600, easing: easings.easeOut })));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * 14 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** Primary result button that slides in above "Back to …" at 1.7s. */
export function SlideIn({ children }: { children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(1700, withTiming(1, { duration: 550, easing: easings.reveal })));
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.get(),
    height: t.get() * sizes.button,
    marginBottom: t.get() * 10,
    transform: [{ translateY: (1 - t.get()) * 10 }],
  }));
  return <Animated.View style={[styles.slideIn, style]}>{children}</Animated.View>;
}

/** 18pt ring spinner. */
export function Spinner() {
  const r = useSharedValue(0);
  useEffect(() => {
    r.set(withRepeat(withTiming(1, { duration: 900, easing: linear }), -1, false));
  }, [r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.get() * 360}deg` }] }));
  return <Animated.View style={[styles.spin, style]} />;
}

export function DoneDot() {
  return (
    <View style={styles.doneDot}>
      <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={colors.white} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M5 12.5l4.5 4.5L19 7.5" />
      </Svg>
    </View>
  );
}


const styles = StyleSheet.create({
  sky: {
    overflow: 'hidden',
    borderBottomLeftRadius: radii.result,
    borderBottomRightRadius: radii.result,
    backgroundColor: colors.skyFallback,
  },
  overcast: { filter: [{ grayscale: 0.85 }, { brightness: 0.86 }, { contrast: 0.92 }] },
  cloud: { position: 'absolute', opacity: 0 },
  badgeRow: { position: 'absolute', left: 0, right: 0, bottom: 34, alignItems: 'center' },
  badge: {
    width: sizes.badge,
    height: sizes.badge,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOk: { boxShadow: shadows.badgeOk },
  badgeFail: { boxShadow: shadows.badgeFail },
  slideIn: { overflow: 'hidden' },
  spin: {
    width: 18,
    height: 18,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.line2Stronger,
    borderTopColor: colors.ink,
  },
  ink: { color: colors.ink },
  steps: { backgroundColor: colors.card, borderRadius: radii.notice, paddingVertical: 4, paddingHorizontal: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  stepLine: { borderTopWidth: 1, borderTopColor: colors.line },
  note: {
    backgroundColor: colors.card,
    borderRadius: radii.notice,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  noteIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteBody: { flex: 1, gap: 2 },
  doneDot: {
    width: 18,
    height: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/**
 * Runs a result screen: calls `request` once, counts seconds while waiting,
 * and blocks the hardware back button until there is an answer (then it calls `onBack`).
 */
export function useResultRun<T extends 'ok' | 'fail'>(request: () => Promise<T>, onBack: () => void) {
  const [phase, setPhase] = useState<ResultPhase>('wait');
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let live = true;
    request().then((r) => {
      if (!live) return;
      // Result moments: success for SIP started / money sent, warning for a failure.
      if (r === 'ok') haptic.success();
      else haptic.warning();
      setPhase(r);
    });
    return () => {
      live = false;
    };
    // Start once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== 'wait') return;
    const iv = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(iv);
  }, [phase]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase !== 'wait') onBack();
      return true;
    });
    return () => sub.remove();
  }, [phase, onBack]);

  return { phase, elapsed };
}

/** "Checking your balance" (done after 2s) + the second step, with spinners. */
export function WaitSteps({ elapsed, first = 'Checking your balance', second }: { elapsed: number; first?: string; second: string }) {
  return (
    <View style={styles.steps}>
      <View style={styles.step}>
        {elapsed >= 2 ? <DoneDot /> : <Spinner />}
        <Text style={[type.body, styles.ink]}>{first}</Text>
      </View>
      <View style={[styles.step, styles.stepLine]}>
        <Spinner />
        <Text style={[type.body, styles.ink]}>{second}</Text>
      </View>
    </View>
  );
}

export const SLOW_NOTE =
  'This is taking longer than usual. You can leave this screen. We’ll send you a notification when it’s done.';

/** White card with a 40pt paper icon circle (result notes). */
export function NoteCard({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.note}>
      <View style={styles.noteIcon}>
        <Icon name={icon} />
      </View>
      <View style={styles.noteBody}>{children}</View>
    </View>
  );
}

