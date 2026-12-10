import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { colors, radii, sizes, type } from '@/theme';
import { Tap } from '@/components/Tap';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'] as const;

/** Amount entry rules (DESIGN.md §6.2): max 2 decimals, max 6 digits. */
export function useAmountInput(initial = '0') {
  const [text, setText] = useState(initial);
  const press = (k: (typeof KEYS)[number]) => {
    setText((prev) => {
      if (k === 'del') return prev.length > 1 ? prev.slice(0, -1) : '0';
      const a = prev === '0' && k !== '.' ? '' : prev;
      if (k === '.' && a.includes('.')) return prev;
      if (a.includes('.') && a.split('.')[1].length >= 2) return prev;
      if (a.replace('.', '').length >= 6) return prev;
      return a + k || '0';
    });
  };
  return { text, value: parseFloat(text) || 0, press, setText };
}

/** 1–9 . 0 ⌫ number pad. */
export function Keypad({ onKey }: { onKey: (k: (typeof KEYS)[number]) => void }) {
  return (
    <View style={styles.grid}>
      {KEYS.map((k) => (
        <Tap
          feedback="key"
          haptic="light"
          key={k}
          role="button"
          accessibilityLabel={k === 'del' ? 'Delete' : k === '.' ? 'Decimal point' : k}
          onPress={() => onKey(k)}
          style={styles.key}
          pressedStyle={styles.pressed}>
          {k === 'del' ? <Icon name="backspace" size={26} /> : <Text style={[type.key, styles.ink]}>{k}</Text>}
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingTop: 6 },
  key: { width: '33.333%', height: sizes.key, borderRadius: radii.key, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.keyPressed },
  ink: { color: colors.ink },
});
