import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { InterTight_500Medium, InterTight_600SemiBold } from '@expo-google-fonts/inter-tight';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { queryClient, useMe } from '@/api/queries';
import { useApi } from '@/api/client';
import { useServerSigner } from '@/api/signer';
import { usePush } from '@/notifications/push';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    InterTight_500Medium,
    InterTight_600SemiBold,
    JetBrainsMono_500Medium,
  });

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

/** Signed out → Welcome / Email / Code. Signed in → tabs. */
function RootNavigator() {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';

  // Register the signed-in user with the backend and make sure the server signer is on their wallet.
  const me = useMe(signedIn);
  useServerSigner(me.data);
  // Push: save this device's token once the backend knows the user; open tapped notifications.
  usePush(signedIn && Boolean(me.data), useApi());
  useEffect(() => {
    if (!__DEV__) return;
    if (me.data) console.log('[api] /me', JSON.stringify(me.data));
    if (me.error) console.warn('[api] /me failed', me.error.message);
  }, [me.data, me.error]);

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  if (status === 'loading') return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: styles.root }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="alerts" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="add-money" />
        <Stack.Screen name="add" />
        <Stack.Screen name="add-seeker" />
        <Stack.Screen name="add-seeker-result" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="fund/[id]" />
        <Stack.Screen name="sip/amount" />
        <Stack.Screen name="sip/review" />
        <Stack.Screen name="sip/manage" />
        <Stack.Screen name="sip/result" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="withdraw/amount" />
        <Stack.Screen name="withdraw/add-address" />
        <Stack.Screen name="withdraw/review" />
        <Stack.Screen name="withdraw/result" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="sell/amount" />
        <Stack.Screen name="sell/review" />
        <Stack.Screen name="sell/result" options={{ gestureEnabled: false, animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
});
