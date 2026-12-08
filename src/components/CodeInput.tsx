import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, shadows, sizes, type } from '@/theme';

type Props = { value: string; onChange: (code: string) => void; length?: number };

/**
 * Six digit boxes backed by one hidden TextInput, so paste and the OS
 * one-time-code autofill fill every box at once (Code.dc.html).
 */
export function CodeInput({ value, onChange, length = 6 }: Props) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => input.current?.focus()} accessible={false}>
      <View style={styles.row}>
        {Array.from({ length }, (_, i) => {
          const digit = value[i] ?? '';
          const isActive = focused && i === active;
          return (
            <View
              key={i}
              aria-label={`Digit ${i + 1}`}
              style={[styles.box, (digit || isActive) && styles.filled, isActive && styles.focusRing]}>
              <Text style={[type.digit, { color: colors.ink }]}>{digit}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        caretHidden
        accessibilityLabel="Verification code"
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  box: {
    width: sizes.digitW,
    height: sizes.digitH,
    borderRadius: radii.digit,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { borderColor: colors.ink },
  focusRing: { boxShadow: shadows.focusRing },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
