import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, type } from '@/theme';

type Props = {
  /** Muted lead-in text, e.g. "Wrong address?" */
  prefix: string;
  link: string;
  onPress: () => void;
  role?: 'link' | 'button';
  /** Colour of the lead-in text (default caption). */
  prefixColor?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * "Prefer Google? Continue with Google" style line: muted text + underlined
 * action. Built as a row instead of nested <Text>, because Android drops the
 * underline of nested text when the parent re-renders.
 */
export function TextLink({ prefix, link, onPress, role = 'link', prefixColor = colors.caption, style }: Props) {
  return (
    <View style={[styles.row, style]}>
      <Text style={[type.small, { color: prefixColor }]}>{prefix} </Text>
      <Pressable role={role} onPress={onPress} hitSlop={8}>
        <Text style={[type.smallStrong, styles.link]}>{link}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  link: { color: colors.ink, textDecorationLine: 'underline' },
});
