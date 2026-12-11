import { Tabs } from 'expo-router/js-tabs';

import { NavPill } from '@/components/NavPill/NavPill';
import { NavVisibilityProvider } from '@/components/NavPill/navVisibility';
import { colors } from '@/theme';

export default function TabsLayout() {
  return (
    <NavVisibilityProvider>
      <Tabs
        tabBar={(props) => <NavPill {...props} />}
        screenOptions={{ headerShown: false, lazy: false, sceneStyle: { backgroundColor: colors.paper } }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
        <Tabs.Screen name="trade" options={{ title: 'Trade' }} />
        <Tabs.Screen name="funds" options={{ title: 'Auto invest' }} />
        <Tabs.Screen name="portfolio" options={{ title: 'Portfolio' }} />
      </Tabs>
    </NavVisibilityProvider>
  );
}
