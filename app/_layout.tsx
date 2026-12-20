import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { ToastHost } from '../src/components/ui/Toast';
import { useTheme } from '../src/hooks/useTheme';
import { NEW_CONVERSATION_ID } from '../src/navigation/conversation';
import {
  configureDailyCheckInHandler,
  isDailyCheckInResponse,
} from '../src/services/dailyCheckIn';
import { useAuthStore } from '../src/store/auth.store';
import { useDailyCheckInStore } from '../src/store/dailyCheckIn.store';
import { usePrivacyStore } from '../src/store/privacy.store';
import { useThemeStore } from '../src/store/theme.store';
import '../src/services/cognito'; // configures Amplify Auth before any screen signs in

SplashScreen.preventAutoHideAsync();
configureDailyCheckInHandler();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({});
  const router = useRouter();
  const segments = useSegments();
  const pathname = usePathname();
  const handledLastResponse = useRef(false);

  const { colors, isDark } = useTheme();
  const privacy = usePrivacyStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const authLoading = useAuthStore((s) => s.isLoading);
  const pendingOpenChat = useDailyCheckInStore((s) => s.pendingOpenChat);

  useEffect(() => {
    useThemeStore.getState().load();
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  // Listen for daily check-in notification taps (both cold-start and warm/background).
  // Taps set a pending flag instead of navigating directly so privacy consent and auth
  // gates in index.tsx always run first.
  useEffect(() => {
    if (!handledLastResponse.current) {
      handledLastResponse.current = true;
      Notifications.getLastNotificationResponseAsync()
        .then((response) => {
          if (isDailyCheckInResponse(response)) {
            useDailyCheckInStore.getState().requestOpenChat();
            Notifications.clearLastNotificationResponseAsync().catch(() => {});
          }
        })
        .catch(() => {});
    }

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      if (isDailyCheckInResponse(response)) {
        useDailyCheckInStore.getState().requestOpenChat();
        Notifications.clearLastNotificationResponseAsync().catch(() => {});
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!pendingOpenChat || !fontsLoaded) return;
    if (privacy !== 'accepted' || authLoading || !user?.onboarding_complete) return;

    const rootSegment = segments[0];
    if (rootSegment !== '(tabs)' && rootSegment !== 'conversation') return;

    if (useDailyCheckInStore.getState().consumeOpenChat()) {
      const targetPath = `/conversation/${NEW_CONVERSATION_ID}`;
      if (pathname !== targetPath) {
        router.push({ pathname: '/conversation/[id]', params: { id: NEW_CONVERSATION_ID } });
      }
    }
  }, [pendingOpenChat, fontsLoaded, privacy, authLoading, user, segments, pathname, router]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      {/* Tracks the keyboard frame by frame, so inputs move with it. It detects the Android
          build's edge-to-edge mode by itself, so it needs no translucency settings. */}
      <KeyboardProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg.primary }}>
          <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.bg.primary} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg.primary } }}>
            <Stack.Screen name="index" />
            {/* No swipe-back: the policy has to be accepted to get any further */}
            <Stack.Screen name="privacy-consent" options={{ gestureEnabled: false }} />
            <Stack.Screen name="privacy-policy" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(onboarding)" />
            <Stack.Screen name="(tabs)" />
            {/* Pushed over the tabs: slides in, swipes back, and has the whole screen to itself */}
            <Stack.Screen
              name="conversation/[id]"
              options={{ animation: Platform.OS === 'android' ? 'slide_from_right' : 'default' }}
            />
          </Stack>
          <ToastHost />
        </View>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
