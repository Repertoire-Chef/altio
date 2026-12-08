import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, type } from '@/theme';

/** "Worth a look ........ All funds" */
export function SectionHeader({ title, link, onPress }: { title: string; link?: string; onPress?: () => void }) {
  return (
    <View style={styles.row}>
      <Text role="heading" style={[type.heading, { color: colors.ink }]}>
        {title}
      </Text>
      {link ? (
        <Pressable role="link" onPress={onPress} hitSlop={8}>
          <Text style={[type.smallStrong, styles.link]}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { color: colors.ink, textDecorationLine: 'underline' },
});
