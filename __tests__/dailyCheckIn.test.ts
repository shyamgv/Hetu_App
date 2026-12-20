const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
  setItem: jest.fn(async (k: string, v: string) => {
    mockStorage.set(k, v);
  }),
  removeItem: jest.fn(async (k: string) => {
    mockStorage.delete(k);
  }),
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
}));

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  DAILY_CHECKIN_CHANNEL_ID,
  DAILY_CHECKIN_ID,
  configureDailyCheckInHandler,
  formatCheckInTime,
  isDailyCheckInResponse,
  loadDailyCheckInPrefs,
  saveDailyCheckInPrefs,
  scheduleDailyCheckIn,
} from '../src/services/dailyCheckIn';
import { useDailyCheckInStore } from '../src/store/dailyCheckIn.store';

const notifs = Notifications as jest.Mocked<typeof Notifications>;

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.clear();
  notifs.getPermissionsAsync.mockResolvedValue({
    granted: true,
    status: 'granted',
    canAskAgain: true,
    expires: 'never',
  } as any);
  notifs.requestPermissionsAsync.mockResolvedValue({
    granted: true,
    status: 'granted',
    canAskAgain: true,
    expires: 'never',
  } as any);
  notifs.setNotificationChannelAsync.mockResolvedValue(null);
  notifs.cancelScheduledNotificationAsync.mockResolvedValue(undefined);
  notifs.scheduleNotificationAsync.mockResolvedValue(DAILY_CHECKIN_ID);
  notifs.getAllScheduledNotificationsAsync.mockResolvedValue([]);
  useDailyCheckInStore.setState({
    loaded: false,
    enabled: false,
    hour: 20,
    minute: 30,
    promptDismissed: false,
    blockedByOS: false,
    pendingOpenChat: false,
  });
});

describe('formatCheckInTime', () => {
  it('formats 24-hour times into readable 12-hour strings', () => {
    expect(formatCheckInTime(0, 0)).toBe('12:00 AM');
    expect(formatCheckInTime(8, 30)).toBe('8:30 AM');
    expect(formatCheckInTime(12, 5)).toBe('12:05 PM');
    expect(formatCheckInTime(20, 30)).toBe('8:30 PM');
    expect(formatCheckInTime(23, 55)).toBe('11:55 PM');
  });
});

describe('isDailyCheckInResponse', () => {
  it('matches only daily_checkin source payloads', () => {
    expect(
      isDailyCheckInResponse({
        notification: { request: { content: { data: { source: 'daily_checkin' } } } },
      } as any)
    ).toBe(true);
    expect(
      isDailyCheckInResponse({
        notification: { request: { content: { data: { screen: 'Chat' } } } },
      } as any)
    ).toBe(false);
    expect(
      isDailyCheckInResponse({
        notification: { request: { content: { data: { screen: 'Other' } } } },
      } as any)
    ).toBe(false);
    expect(isDailyCheckInResponse(null)).toBe(false);
  });
});

describe('configureDailyCheckInHandler', () => {
  it('uses SDK 54 banner/list flags and stays silent', async () => {
    configureDailyCheckInHandler();
    expect(notifs.setNotificationHandler).toHaveBeenCalledTimes(1);
    const handler = notifs.setNotificationHandler.mock.calls[0][0];
    const behavior = await handler!.handleNotification({} as any);
    expect(behavior).toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
  });
});

describe('scheduleDailyCheckIn', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    (Platform as any).OS = originalOS;
  });

  it('creates Android channel first, requests alert-only iOS permission, cancels existing reminder, and schedules one daily check-in', async () => {
    (Platform as any).OS = 'android';
    const callOrder: string[] = [];
    notifs.setNotificationChannelAsync.mockImplementation(async () => {
      callOrder.push('channel');
      return null;
    });
    notifs.getPermissionsAsync.mockImplementation(async () => {
      callOrder.push('getPermissions');
      return {
        granted: false,
        status: 'undetermined',
        canAskAgain: true,
        expires: 'never',
      } as any;
    });
    notifs.requestPermissionsAsync.mockImplementation(async () => {
      callOrder.push('requestPermissions');
      return {
        granted: true,
        status: 'granted',
        canAskAgain: true,
        expires: 'never',
      } as any;
    });

    const res = await scheduleDailyCheckIn(8, 30);

    expect(res).toEqual({ ok: true });
    expect(callOrder).toEqual(['channel', 'getPermissions', 'requestPermissions']);
    expect(notifs.requestPermissionsAsync).toHaveBeenCalledWith({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: false,
      },
    });
    expect(notifs.setNotificationChannelAsync).toHaveBeenCalledWith(
      DAILY_CHECKIN_CHANNEL_ID,
      expect.objectContaining({
        name: 'Daily Check-In',
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: null,
        enableVibrate: false,
        showBadge: false,
      })
    );
    expect(notifs.cancelScheduledNotificationAsync).toHaveBeenCalledWith(DAILY_CHECKIN_ID);
    expect(notifs.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: DAILY_CHECKIN_ID,
        content: expect.objectContaining({
          sound: false,
          data: { screen: 'Chat', source: 'daily_checkin' },
        }),
        trigger: {
          type: 'daily',
          hour: 8,
          minute: 30,
          channelId: DAILY_CHECKIN_CHANNEL_ID,
        },
      })
    );
  });

  it('returns error result when scheduling throws', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    notifs.scheduleNotificationAsync.mockRejectedValueOnce(new Error('OS failure'));

    const res = await scheduleDailyCheckIn(20, 30);

    expect(res).toEqual({ ok: false, reason: 'error' });
    warn.mockRestore();
  });

  it('does not request permission again when permanently denied', async () => {
    notifs.getPermissionsAsync.mockResolvedValue({
      granted: false,
      status: 'denied',
      canAskAgain: false,
      expires: 'never',
    } as any);

    const res = await scheduleDailyCheckIn(20, 30);

    expect(res).toEqual({ ok: false, reason: 'denied', canAskAgain: false });
    expect(notifs.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(notifs.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('useDailyCheckInStore', () => {
  it('enables, saves preferences, and dismisses the Home prompt', async () => {
    const res = await useDailyCheckInStore.getState().enable(9, 15);
    expect(res).toEqual({ ok: true });
    expect(useDailyCheckInStore.getState()).toMatchObject({
      enabled: true,
      hour: 9,
      minute: 15,
      promptDismissed: true,
      blockedByOS: false,
    });
    expect(await loadDailyCheckInPrefs()).toEqual({
      enabled: true,
      hour: 9,
      minute: 15,
      promptDismissed: true,
    });
  });

  it('turns off enabled state on load when OS permission was revoked', async () => {
    await saveDailyCheckInPrefs({ enabled: true, hour: 20, minute: 30, promptDismissed: true });
    notifs.getPermissionsAsync.mockResolvedValue({
      granted: false,
      status: 'denied',
      canAskAgain: false,
      expires: 'never',
    } as any);

    await useDailyCheckInStore.getState().load();

    expect(useDailyCheckInStore.getState()).toMatchObject({
      loaded: true,
      enabled: false,
      blockedByOS: true,
    });
    expect((await loadDailyCheckInPrefs()).enabled).toBe(false);
  });

  it('self-heals a missing OS schedule when enabled and permitted', async () => {
    await saveDailyCheckInPrefs({ enabled: true, hour: 21, minute: 0, promptDismissed: true });
    notifs.getAllScheduledNotificationsAsync.mockResolvedValue([]);

    await useDailyCheckInStore.getState().load();

    expect(notifs.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(useDailyCheckInStore.getState().enabled).toBe(true);
  });

  it('cancels on logout while keeping the preferred time', async () => {
    await useDailyCheckInStore.getState().enable(7, 45);
    useDailyCheckInStore.getState().requestOpenChat();

    await useDailyCheckInStore.getState().resetOnLogout();

    expect(notifs.cancelScheduledNotificationAsync).toHaveBeenLastCalledWith(DAILY_CHECKIN_ID);
    expect(useDailyCheckInStore.getState()).toMatchObject({
      enabled: false,
      hour: 7,
      minute: 45,
      pendingOpenChat: false,
    });
  });

  it('keeps enabled false and does not mark blockedByOS when scheduling fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    useDailyCheckInStore.setState({ enabled: true, hour: 20, minute: 30, blockedByOS: false });
    await saveDailyCheckInPrefs({ enabled: true, hour: 20, minute: 30, promptDismissed: true });
    notifs.scheduleNotificationAsync.mockRejectedValueOnce(new Error('OS failure'));

    const res = await useDailyCheckInStore.getState().enable(9, 0);

    expect(res).toEqual({ ok: false, reason: 'error' });
    expect(useDailyCheckInStore.getState()).toMatchObject({
      enabled: false,
      blockedByOS: false,
    });
    expect((await loadDailyCheckInPrefs()).enabled).toBe(false);
    warn.mockRestore();
  });

  it('setTime saves time without scheduling when disabled', async () => {
    const res = await useDailyCheckInStore.getState().setTime(7, 15);

    expect(res).toEqual({ ok: true });
    expect(notifs.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(notifs.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(useDailyCheckInStore.getState()).toMatchObject({
      enabled: false,
      hour: 7,
      minute: 15,
    });
    expect(await loadDailyCheckInPrefs()).toMatchObject({
      enabled: false,
      hour: 7,
      minute: 15,
    });
  });

  it('setTime reschedules when already enabled', async () => {
    await useDailyCheckInStore.getState().enable(20, 30);
    notifs.scheduleNotificationAsync.mockClear();

    const res = await useDailyCheckInStore.getState().setTime(8, 30);

    expect(res).toEqual({ ok: true });
    expect(notifs.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(useDailyCheckInStore.getState()).toMatchObject({
      enabled: true,
      hour: 8,
      minute: 30,
    });
  });

  it('consumes pendingOpenChat only once', () => {
    useDailyCheckInStore.getState().requestOpenChat();
    expect(useDailyCheckInStore.getState().consumeOpenChat()).toBe(true);
    expect(useDailyCheckInStore.getState().consumeOpenChat()).toBe(false);
  });
});
