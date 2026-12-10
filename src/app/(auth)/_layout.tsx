import { Stack } from 'expo-router';
import { KeyboardAvoidingView, StyleSheet } from 'react-native';

import { colors } from '@/theme';

export const unstable_settings = { anchor: 'welcome' };

/**
 * One keyboard-avoiding wrapper for all sign-in screens. Per-screen wrappers only react to the
 * keyboard *opening*, so Code (which appears with the keyboard already open from Email) got no
 * room for it and its button sat lower than Email's.
 */
export default function AuthLayout() {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.root}>
      <Stack screenOptions={{ headerShown: false, contentStyle: styles.root }}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="email" />
        <Stack.Screen name="code" />
      </Stack>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
});
