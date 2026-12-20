import { create } from 'zustand';
import {
  DEFAULT_CHECKIN_HOUR,
  DEFAULT_CHECKIN_MINUTE,
  cancelDailyCheckIn,
  getNotificationPermissionState,
  isDailyCheckInScheduled,
  loadDailyCheckInPrefs,
  saveDailyCheckInPrefs,
  scheduleDailyCheckIn,
  type DailyCheckInPrefs,
  type ScheduleResult,
} from '../services/dailyCheckIn';

interface DailyCheckInState extends DailyCheckInPrefs {
  loaded: boolean;
  /** True when the OS currently denies notification permission and will not re-prompt. */
  blockedByOS: boolean;
  /** Set when a user taps a daily check-in notification, consumed once app gates are ready. */
  pendingOpenChat: boolean;

  load: () => Promise<void>;
  enable: (hour?: number, minute?: number) => Promise<ScheduleResult>;
  /** Saves a new preferred time; reschedules only if reminders are already enabled. */
  setTime: (hour: number, minute: number) => Promise<ScheduleResult>;
  disable: () => Promise<void>;
  dismissPrompt: () => Promise<void>;
  /** Called on logout/account deletion so signed-out devices stop getting nudged. */
  resetOnLogout: () => Promise<void>;
  requestOpenChat: () => void;
  consumeOpenChat: () => boolean;
}

function toPrefs(s: DailyCheckInState): DailyCheckInPrefs {
  return {
    enabled: s.enabled,
    hour: s.hour,
    minute: s.minute,
    promptDismissed: s.promptDismissed,
  };
}

export const useDailyCheckInStore = create<DailyCheckInState>((set, get) => ({
  loaded: false,
  enabled: false,
  hour: DEFAULT_CHECKIN_HOUR,
  minute: DEFAULT_CHECKIN_MINUTE,
  promptDismissed: false,
  blockedByOS: false,
  pendingOpenChat: false,

  load: async () => {
    const prefs = await loadDailyCheckInPrefs();
    const perm = await getNotificationPermissionState();
    let enabled = prefs.enabled;

    if (enabled && !perm.granted) {
      // Permission was revoked in OS Settings — keep stored state honest.
      enabled = false;
      await saveDailyCheckInPrefs({ ...prefs, enabled: false });
    } else if (enabled && perm.granted) {
      // Self-heal if the OS dropped the scheduled notification (e.g. after backup restore).
      const exists = await isDailyCheckInScheduled();
      if (!exists) {
        await scheduleDailyCheckIn(prefs.hour, prefs.minute).catch(() => {});
      }
    }

    set({
      ...prefs,
      enabled,
      loaded: true,
      blockedByOS: !perm.granted && !perm.canAskAgain,
    });
  },

  enable: async (hour, minute) => {
    const current = get();
    const targetHour = hour ?? current.hour;
    const targetMinute = minute ?? current.minute;

    const result = await scheduleDailyCheckIn(targetHour, targetMinute);
    if (!result.ok) {
      const next: DailyCheckInPrefs = {
        ...toPrefs(current),
        enabled: false,
      };
      set({
        enabled: false,
        ...(result.reason === 'denied' ? { blockedByOS: !result.canAskAgain } : {}),
      });
      if (current.enabled) {
        await saveDailyCheckInPrefs(next);
      }
      return result;
    }

    const next: DailyCheckInPrefs = {
      enabled: true,
      hour: targetHour,
      minute: targetMinute,
      promptDismissed: true,
    };
    set({ ...next, loaded: true, blockedByOS: false });
    await saveDailyCheckInPrefs(next);
    return result;
  },

  setTime: async (hour, minute) => {
    const current = get();
    if (current.enabled) {
      return get().enable(hour, minute);
    }
    const next: DailyCheckInPrefs = {
      ...toPrefs(current),
      hour,
      minute,
    };
    set({ hour, minute });
    await saveDailyCheckInPrefs(next);
    return { ok: true };
  },

  disable: async () => {
    await cancelDailyCheckIn();
    const next: DailyCheckInPrefs = {
      ...toPrefs(get()),
      enabled: false,
      promptDismissed: true,
    };
    set(next);
    await saveDailyCheckInPrefs(next);
  },

  dismissPrompt: async () => {
    const next: DailyCheckInPrefs = {
      ...toPrefs(get()),
      promptDismissed: true,
    };
    set(next);
    await saveDailyCheckInPrefs(next);
  },

  resetOnLogout: async () => {
    await cancelDailyCheckIn();
    const current = get();
    const next: DailyCheckInPrefs = {
      enabled: false,
      hour: current.hour,
      minute: current.minute,
      promptDismissed: current.promptDismissed,
    };
    set({ ...next, pendingOpenChat: false });
    await saveDailyCheckInPrefs(next);
  },

  requestOpenChat: () => set({ pendingOpenChat: true }),

  consumeOpenChat: () => {
    if (!get().pendingOpenChat) return false;
    set({ pendingOpenChat: false });
    return true;
  },
}));
