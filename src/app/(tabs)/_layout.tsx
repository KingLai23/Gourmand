import { Tabs } from 'expo-router/js-tabs';

import { useConnections } from '@/api/follows';
import { FloatingTabBar } from '@/components/FloatingTabBar';
import { TabBlurTarget, TabBlurTargetsProvider } from '@/components/TabBlurTargets';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const { colors } = useTheme();
  const { session } = useAuth();
  // Requests to follow you show as a count on the Followers tab.
  const requests = useConnections({ poll: true }).data?.requests.length ?? 0;

  return (
    // Each screen is a blur target, so the floating tab bar can frost what scrolls under it.
    <TabBlurTargetsProvider>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenLayout={({ route, children }) => <TabBlurTarget routeKey={route.key}>{children}</TabBlurTarget>}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="restaurants" options={{ title: 'Restaurants' }} />
        {/* You and Followers need an account; without one the bar is just Home and Restaurants
            (user request 2026-12-18). */}
        <Tabs.Protected guard={session !== null}>
          <Tabs.Screen name="profile" options={{ title: 'You' }} />
          <Tabs.Screen
            name="followers"
            options={{
              title: 'Followers',
              tabBarBadge: requests || undefined,
              tabBarAccessibilityLabel: requests
                ? `Followers, ${requests} ${requests === 1 ? 'follow request' : 'follow requests'}`
                : undefined,
            }}
          />
        </Tabs.Protected>
      </Tabs>
    </TabBlurTargetsProvider>
  );
}
