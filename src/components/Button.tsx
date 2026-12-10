import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { PopTick, Spinner, Swap } from '@/components/Feedback';
import { Tap } from '@/components/Tap';
import { colors, radii, sizes, type } from '@/theme';

type Props = {
  label: string;
  onPress?: () => void;
  /**
   * primary = black filled, secondary = outlined on a translucent white
   * (sign-in), outline = outlined on solid white, pale = the "Copied" state.
   */
  variant?: 'primary' | 'secondary' | 'outline' | 'pale';
  disabled?: boolean;
  /**
   * busy = spinner + `busyLabel`, taps ignored; done = tick + `doneLabel` (DESIGN.md §7.5).
   * The label swaps with a short fade-up.
   */
  status?: 'idle' | 'busy' | 'done';
  busyLabel?: string;
  doneLabel?: string;
  leading?: ReactNode;
  /** Receives the label colour so icons can match it. */
  trailing?: (color: string) => ReactNode;
  gap?: number;
  /** Label style; 'buttonSm' = 15/500 for 48pt buttons inside cards. */
  textType?: 'button' | 'buttonSm';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  status = 'idle',
  busyLabel,
  doneLabel,
  leading,
  trailing,
  gap = 8,
  textType = 'button',
  style,
  testID,
}: Props) {
  const working = status !== 'idle';
  const textColor = disabled
    ? colors.disabledText
    : variant === 'primary'
      ? colors.white
      : variant === 'pale'
        ? colors.paleSkyText
        : colors.ink;
  const text = (s: string) => <Text style={[type[textType], { color: textColor }]}>{s}</Text>;

  return (
    <Tap
      role="button"
      aria-disabled={disabled || working}
      aria-busy={status === 'busy'}
      accessibilityLabel={status === 'busy' ? busyLabel : status === 'done' ? doneLabel : label}
      disabled={disabled || working}
      onPress={onPress}
      testID={testID}
      feedback="button"
      haptic="light"
      style={[styles.base, disabled ? styles.disabled : styles[variant], style]}
      pressedStyle={variant === 'primary' ? styles.primaryPressed : styles.lightPressed}>
      {status === 'busy' ? (
        <Swap key={`busy-${busyLabel}`} style={[styles.row, styles.busyGap]}>
          <Spinner tone={variant === 'primary' ? 'light' : 'dark'} />
          {text(busyLabel ?? label)}
        </Swap>
      ) : status === 'done' ? (
        <Swap key="done" style={[styles.row, styles.doneGap]}>
          <PopTick color={textColor} />
          {text(doneLabel ?? label)}
        </Swap>
      ) : (
        <View style={[styles.row, { gap }]}>
          {leading}
          {text(label)}
          {trailing?.(textColor)}
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: {
    height: sizes.button,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  busyGap: { gap: 12 },
  doneGap: { gap: 10 },
  primary: { backgroundColor: colors.ink },
  primaryPressed: { backgroundColor: colors.pressed },
  secondary: { backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.outline },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.outline },
  pale: { backgroundColor: colors.paleSky },
  lightPressed: { backgroundColor: colors.outlinePressed, borderColor: colors.ink },
  disabled: { backgroundColor: colors.disabledBg },
});
