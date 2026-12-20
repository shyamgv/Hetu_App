import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const DAILY_CHECKIN_ID = 'hetu-daily-checkin';
export const DAILY_CHECKIN_CHANNEL_ID = 'daily-reflection';
export const DEFAULT_CHECKIN_HOUR = 20;
export const DEFAULT_CHECKIN_MINUTE = 30;
const STORAGE_KEY = 'hetu_daily_checkin_prefs';

export interface DailyCheckInPrefs {
  enabled: boolean;
  /** 0–23 in the user's local timezone */
  hour: number;
  /** 0–59 */
  minute: number;
  promptDismissed: boolean;
}

export interface CheckInPreset {
  id: string;
  label: string;
  hour: number;
  minute: number;
  icon: 'sunny-outline' | 'partly-sunny-outline' | 'moon-outline' | 'bed-outline';
}

export const CHECKIN_PRESETS: CheckInPreset[] = [
  { id: 'morning', label: 'Morning', hour: 8, minute: 30, icon: 'sunny-outline' },
  { id: 'midday', label: 'Midday', hour: 12, minute: 30, icon: 'partly-sunny-outline' },
  { id: 'evening', label: 'Evening', hour: 20, minute: 30, icon: 'moon-outline' },
  { id: 'night', label: 'Night', hour: 21, minute: 30, icon: 'bed-outline' },
];

export const DEFAULT_PREFS: DailyCheckInPrefs = {
  enabled: false,
  hour: DEFAULT_CHECKIN_HOUR,
  minute: DEFAULT_CHECKIN_MINUTE,
  promptDismissed: false,
};

export type ScheduleResult =
  | { ok: true }
  | { ok: false; reason: 'denied'; canAskAgain: boolean }
  | { ok: false; reason: 'error' };

export interface NotificationPermissionState {
  granted: boolean;
  canAskAgain: boolean;
}

let handlerConfigured = false;

/**
 * Ensures notifications display calmly if triggered while the app is open.
 * Safe to call multiple times (only registers once).
 */
export function configureDailyCheckInHandler(): void {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

function clampHour(hour: number): number {
  return Math.max(0, Math.min(23, Math.floor(hour)));
}

function clampMinute(minute: number): number {
  return Math.max(0, Math.min(59, Math.floor(minute)));
}

/** Formats 24-hour time as a 12-hour label, e.g. 20, 30 → "8:30 PM". */
export function formatCheckInTime(hour: number, minute: number): string {
  const h = clampHour(hour);
  const m = clampMinute(minute);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayHour = h % 12 === 0 ? 12 : h % 12;
  const displayMinute = String(m).padStart(2, '0');
  return `${displayHour}:${displayMinute} ${period}`;
}

/** True when a notification tap came from the daily check-in nudge. */
export function isDailyCheckInResponse(
  response: Notifications.NotificationResponse | null | undefined
): boolean {
  const data = response?.notification?.request?.content?.data as Record<string, unknown> | undefined;
  return data?.source === 'daily_checkin';
}

export async function loadDailyCheckInPrefs(): Promise<DailyCheckInPrefs> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<DailyCheckInPrefs>;
    return {
      enabled: Boolean(parsed.enabled),
      hour: typeof parsed.hour === 'number' ? clampHour(parsed.hour) : DEFAULT_CHECKIN_HOUR,
      minute: typeof parsed.minute === 'number' ? clampMinute(parsed.minute) : DEFAULT_CHECKIN_MINUTE,
      promptDismissed: Boolean(parsed.promptDismissed),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function saveDailyCheckInPrefs(prefs: DailyCheckInPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        enabled: prefs.enabled,
        hour: clampHour(prefs.hour),
        minute: clampMinute(prefs.minute),
        promptDismissed: prefs.promptDismissed,
      })
    );
  } catch (e) {
    console.warn('[DailyCheckIn] Failed to save preferences:', e);
  }
}

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  try {
    const perm = await Notifications.getPermissionsAsync();
    return {
      granted: perm.granted || perm.status === 'granted',
      canAskAgain: perm.canAskAgain ?? true,
    };
  } catch {
    return { granted: false, canAskAgain: true };
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(DAILY_CHECKIN_CHANNEL_ID, {
    name: 'Daily Check-In',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    enableVibrate: false,
    showBadge: false,
  });
}

/**
 * Requests permission if needed, ensures the Android channel exists, cancels any
 * previous reminder, and schedules a single repeating local notification at the
 * given local time.
 */
export async function scheduleDailyCheckIn(
  hour: number = DEFAULT_CHECKIN_HOUR,
  minute: number = DEFAULT_CHECKIN_MINUTE
): Promise<ScheduleResult> {
  const safeHour = clampHour(hour);
  const safeMinute = clampMinute(minute);

  try {
    // Create Android channel before checking/requesting permission (Expo guidance)
    await ensureAndroidChannel();

    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted || existing.status === 'granted';
    let canAskAgain = existing.canAskAgain ?? true;

    if (!granted && canAskAgain) {
      const requested = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: false,
          allowSound: false,
        },
      });
      granted = requested.granted || requested.status === 'granted';
      canAskAgain = requested.canAskAgain ?? false;
    }

    if (!granted) {
      return { ok: false, reason: 'denied', canAskAgain };
    }

    // Strictly one daily reminder at a time
    await Notifications.cancelScheduledNotificationAsync(DAILY_CHECKIN_ID).catch(() => {});

    const trigger: Notifications.DailyTriggerInput = {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: safeHour,
      minute: safeMinute,
      ...(Platform.OS === 'android' ? { channelId: DAILY_CHECKIN_CHANNEL_ID } : {}),
    };

    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_CHECKIN_ID,
      content: {
        title: 'A quiet moment for clarity',
        body: "What's been on your mind today? Let's unpack it together.",
        sound: false,
        data: { screen: 'Chat', source: 'daily_checkin' },
      },
      trigger,
    });

    return { ok: true };
  } catch (e) {
    console.warn('[DailyCheckIn] Failed to schedule notification:', e);
    return { ok: false, reason: 'error' };
  }
}

/** Cancels the scheduled daily check-in if one exists. */
export async function cancelDailyCheckIn(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(DAILY_CHECKIN_ID);
  } catch (e) {
    console.warn('[DailyCheckIn] Failed to cancel notification:', e);
  }
}

/** True when the daily check-in notification is currently scheduled with the OS. */
export async function isDailyCheckInScheduled(): Promise<boolean> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.some((n) => n.identifier === DAILY_CHECKIN_ID);
  } catch {
    return false;
  }
}
