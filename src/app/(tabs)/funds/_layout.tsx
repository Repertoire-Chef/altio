import { Stack } from 'expo-router';

import { colors } from '@/theme';

export const unstable_settings = { anchor: 'index' };

/** Funds tab: list → fund group. Fund pages open over the tabs (no nav pill). */
export default function FundsLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }} />;
}
