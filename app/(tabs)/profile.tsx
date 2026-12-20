import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Alert, ActivityIndicator, Switch, Linking, Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/auth.store';
import { useProfileStore } from '../../src/store/profile.store';
import { useUsageStore } from '../../src/store/usage.store';
import { useDailyCheckInStore } from '../../src/store/dailyCheckIn.store';
import type { ThemePreference } from '../../src/store/theme.store';
import { formatCheckInTime } from '../../src/services/dailyCheckIn';
import {
  CheckInTimeModal,
  showNotificationsDeniedAlert,
} from '../../src/components/reminders/CheckInTimeModal';
import { UsageMeter } from '../../src/components/usage/UsageMeter';
import { showToast } from '../../src/components/ui/Toast';
import { useTheme, useThemedStyles } from '../../src/hooks/useTheme';
import { haptic } from '../../src/utils/haptics';
import { getErrorMessage } from '../../src/utils/errors';
import type { ThemeColors } from '../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../src/constants/layout';

const THEME_OPTIONS: {
  id: ThemePreference;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { id: 'light', label: 'Light', icon: 'sunny-outline' },
  { id: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { colors, isDark, preference, systemMode, setPreference } = useTheme();
  const styles = useThemedStyles(createStyles);

  const { user, logout, deleteAccount } = useAuthStore();
  const [deleting, setDeleting] = useState(false);
  const { profile, loadProfile } = useProfileStore();
  const usage = useUsageStore((s) => s.usage);
  const refreshUsage = useUsageStore((s) => s.refresh);
  const checkInEnabled = useDailyCheckInStore((s) => s.enabled);
  const checkInHour = useDailyCheckInStore((s) => s.hour);
  const checkInMinute = useDailyCheckInStore((s) => s.minute);
  const checkInBlockedByOS = useDailyCheckInStore((s) => s.blockedByOS);
  const loadCheckIn = useDailyCheckInStore((s) => s.load);
  const enableCheckIn = useDailyCheckInStore((s) => s.enable);
  const setCheckInTime = useDailyCheckInStore((s) => s.setTime);
  const disableCheckIn = useDailyCheckInStore((s) => s.disable);
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [isUpdatingCheckIn, setIsUpdatingCheckIn] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  // Refresh usage and sync reminder permission status whenever this tab is shown
  useFocusEffect(
    useCallback(() => {
      refreshUsage();
      loadCheckIn();
    }, [refreshUsage, loadCheckIn])
  );

  function handleSelectTheme(next: ThemePreference) {
    if (next === preference) return;
    haptic.selection();
    setPreference(next);
  }

  async function handleToggleCheckIn(nextEnabled: boolean) {
    if (isUpdatingCheckIn) return;
    haptic.selection();
    setIsUpdatingCheckIn(true);
    try {
      if (!nextEnabled) {
        await disableCheckIn();
        showToast('Daily check-in turned off', 'info');
        return;
      }
      const result = await enableCheckIn(checkInHour, checkInMinute);
      if (result.ok) {
        haptic.success();
        showToast(`Daily check-in set for ${formatCheckInTime(checkInHour, checkInMinute)}`, 'success');
      } else if (result.reason === 'denied') {
        showNotificationsDeniedAlert(result.canAskAgain);
      } else {
        haptic.error();
        showToast("Couldn't set your daily check-in. Please try again.", 'error');
      }
    } finally {
      setIsUpdatingCheckIn(false);
    }
  }

  async function handleSaveCheckInTime(selectedHour: number, selectedMinute: number) {
    if (isUpdatingCheckIn) return;
    setIsUpdatingCheckIn(true);
    const wasEnabled = checkInEnabled;
    try {
      const result = await setCheckInTime(selectedHour, selectedMinute);
      setTimePickerOpen(false);
      if (result.ok) {
        haptic.success();
        const formatted = formatCheckInTime(selectedHour, selectedMinute);
        showToast(
          wasEnabled ? `Daily check-in set for ${formatted}` : `Reminder time saved for ${formatted}`,
          'success'
        );
      } else if (result.reason === 'denied') {
        showNotificationsDeniedAlert(result.canAskAgain);
      } else {
        haptic.error();
        showToast("Couldn't set your daily check-in. Please try again.", 'error');
      }
    } finally {
      setIsUpdatingCheckIn(false);
    }
  }

  async function handleLogout() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, your conversations and your insights, and removes your sign-in. This can\'t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
              router.replace('/(auth)/login');
            } catch (err: unknown) {
              // The account is still there (or only partly deleted): the user can try again
              Alert.alert(
                'Could not delete your account',
                getErrorMessage(err, 'Something went wrong. Please try again.')
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  }

  const themeSubtitle =
    preference === 'system'
      ? `Matches your device (${systemMode === 'light' ? 'Light' : 'Dark'})`
      : preference === 'light'
        ? 'Always uses light appearance'
        : 'Always uses dark appearance';

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.full_name?.[0]?.toUpperCase() ?? 'H'}
            </Text>
          </View>
          <Text style={styles.name}>{user?.full_name ?? 'User'}</Text>
          <Text style={styles.email}>{user?.email}</Text>
        </View>

        {/* Profile details */}
        {profile && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Profile</Text>
            <View style={styles.card}>
              {profile.occupation && <InfoRow icon="briefcase-outline" label="Occupation" value={profile.occupation} styles={styles} colors={colors} />}
              {profile.location && <InfoRow icon="location-outline" label="Location" value={profile.location} styles={styles} colors={colors} />}
              {profile.education && <InfoRow icon="school-outline" label="Education" value={profile.education} styles={styles} colors={colors} />}
              {profile.age && <InfoRow icon="calendar-outline" label="Age" value={String(profile.age)} styles={styles} colors={colors} />}
              {profile.hobbies && profile.hobbies.length > 0 && (
                <InfoRow icon="heart-outline" label="Hobbies" value={profile.hobbies.join(', ')} styles={styles} colors={colors} />
              )}
              {profile.bio && <InfoRow icon="document-text-outline" label="About" value={profile.bio} styles={styles} colors={colors} />}
            </View>
          </View>
        )}

        {/* Daily allowance (hidden until loaded, e.g. while offline) */}
        {usage && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Today's usage</Text>
            <UsageMeter />
          </View>
        )}

        {/* Appearance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.card}>
            <View style={styles.themeHeaderRow}>
              <View style={styles.settingIcon}>
                <Ionicons
                  name={isDark ? 'moon-outline' : 'sunny-outline'}
                  size={18}
                  color={colors.accent.icon}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Theme</Text>
                <Text style={styles.settingSub}>{themeSubtitle}</Text>
              </View>
            </View>
            <View style={styles.themeSegmented} accessibilityRole="radiogroup">
              {THEME_OPTIONS.map((opt) => {
                const active = preference === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    style={({ pressed }) => [
                      styles.themeOption,
                      active && styles.themeOptionActive,
                      pressed && !active && styles.themeOptionPressed,
                    ]}
                    onPress={() => handleSelectTheme(opt.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    accessibilityLabel={`${opt.label} theme`}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={16}
                      color={active ? colors.white : colors.text.secondary}
                    />
                    <Text style={[styles.themeOptionText, active && styles.themeOptionTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Daily check-in reminder */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily check-in</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="notifications-outline" size={18} color={colors.accent.icon} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>Daily reminder</Text>
                <Text style={styles.settingSub}>
                  {checkInEnabled
                    ? `Once a day at ${formatCheckInTime(checkInHour, checkInMinute)}`
                    : checkInBlockedByOS
                      ? 'Notifications are blocked in Settings'
                      : 'One calm nudge a day, stored on your device'}
                </Text>
                {checkInBlockedByOS && !checkInEnabled && (
                  <TouchableOpacity
                    onPress={() => Linking.openSettings()}
                    hitSlop={8}
                    accessibilityRole="button"
                  >
                    <Text style={styles.openSettingsLink}>Open Settings</Text>
                  </TouchableOpacity>
                )}
              </View>
              <Switch
                value={checkInEnabled}
                onValueChange={handleToggleCheckIn}
                disabled={isUpdatingCheckIn}
                trackColor={{ false: colors.bg.border, true: colors.teal[600] }}
                thumbColor={colors.white}
                accessibilityLabel="Toggle daily check-in reminder"
              />
            </View>
            <TouchableOpacity
              style={styles.timeRow}
              onPress={() => {
                haptic.light();
                setTimePickerOpen(true);
              }}
              disabled={isUpdatingCheckIn}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Change daily check-in time"
            >
              <Ionicons name="time-outline" size={18} color={colors.accent.icon} />
              <Text style={styles.timeLabel}>Reminder time</Text>
              <Text style={styles.timeValue}>{formatCheckInTime(checkInHour, checkInMinute)}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.text.tertiary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => router.push('/privacy-policy')}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.accent.icon} />
            <Text style={styles.linkBtnText}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.text.tertiary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.sentiment.negative} />
            <Text style={styles.dangerBtnText}>Sign out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={handleDeleteAccount}
            disabled={deleting}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            {deleting ? (
              <ActivityIndicator size="small" color={colors.sentiment.negative} />
            ) : (
              <Ionicons name="trash-outline" size={20} color={colors.sentiment.negative} />
            )}
            <Text style={styles.dangerBtnText}>{deleting ? 'Deleting account…' : 'Delete account'}</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      <CheckInTimeModal
        visible={timePickerOpen}
        initialHour={checkInHour}
        initialMinute={checkInMinute}
        saveOnly={!checkInEnabled}
        onConfirm={handleSaveCheckInTime}
        onClose={() => setTimePickerOpen(false)}
      />
    </SafeAreaView>
  );
}

function InfoRow({
  icon,
  label,
  value,
  styles,
  colors,
}: {
  icon: string;
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
  colors: ThemeColors;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as never} size={16} color={colors.accent.icon} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg.primary },
    scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },

    header: { alignItems: 'center', marginBottom: Spacing.xl },
    avatar: {
      width: 88, height: 88, borderRadius: 44,
      backgroundColor: colors.teal[600], alignItems: 'center', justifyContent: 'center',
      marginBottom: Spacing.md,
      shadowColor: colors.teal[500], shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.35, shadowRadius: 16, elevation: 8,
    },
    avatarText: { fontSize: 40, fontWeight: FontWeight.bold, color: colors.white },
    name: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: colors.text.primary },
    email: { fontSize: FontSize.sm, color: colors.text.secondary, marginTop: 4 },

    section: { marginBottom: Spacing.xl },
    sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: colors.text.primary, marginBottom: Spacing.md },

    card: {
      borderRadius: BorderRadius.lg, padding: Spacing.lg,
      borderWidth: 1, borderColor: colors.bg.border,
      backgroundColor: colors.bg.secondary,
    },

    infoRow: {
      flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm,
      paddingVertical: Spacing.sm,
      borderBottomWidth: 1, borderBottomColor: colors.bg.border,
    },
    infoLabel: { fontSize: FontSize.xs, color: colors.text.tertiary, marginBottom: 2 },
    infoValue: { fontSize: FontSize.md, color: colors.text.primary },

    themeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      marginBottom: Spacing.md,
    },
    themeSegmented: {
      flexDirection: 'row',
      gap: Spacing.xs,
      padding: 4,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.bg.tertiary,
      borderWidth: 1,
      borderColor: colors.bg.border,
    },
    themeOption: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: Spacing.sm + 2,
      borderRadius: BorderRadius.sm,
    },
    themeOptionActive: {
      backgroundColor: colors.teal[600],
    },
    themeOptionPressed: {
      opacity: 0.7,
    },
    themeOptionText: {
      fontSize: FontSize.sm,
      fontWeight: FontWeight.semibold,
      color: colors.text.secondary,
    },
    themeOptionTextActive: {
      color: colors.white,
    },

    settingRow: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      paddingBottom: Spacing.md,
      borderBottomWidth: 1, borderBottomColor: colors.bg.border,
    },
    settingIcon: {
      width: 34, height: 34, borderRadius: BorderRadius.sm,
      backgroundColor: colors.accent.softBg,
      alignItems: 'center', justifyContent: 'center',
    },
    settingLabel: { fontSize: FontSize.md, color: colors.text.primary, fontWeight: FontWeight.semibold },
    settingSub: { fontSize: FontSize.xs, color: colors.text.secondary, marginTop: 2 },
    openSettingsLink: {
      fontSize: FontSize.xs,
      color: colors.accent.text,
      fontWeight: FontWeight.semibold,
      marginTop: Spacing.xs,
    },
    timeRow: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      paddingTop: Spacing.md,
    },
    timeLabel: { flex: 1, fontSize: FontSize.md, color: colors.text.primary },
    timeValue: { fontSize: FontSize.sm, color: colors.accent.text, fontWeight: FontWeight.semibold },

    linkBtn: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      backgroundColor: colors.bg.secondary, padding: Spacing.md, marginBottom: Spacing.md,
      borderRadius: BorderRadius.md, borderWidth: 1, borderColor: colors.bg.border,
    },
    linkBtnText: { flex: 1, color: colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.semibold },

    dangerBtn: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      backgroundColor: colors.bg.secondary, padding: Spacing.md,
      borderRadius: BorderRadius.md, borderWidth: 1, borderColor: colors.sentiment.negative + '40',
    },
    dangerBtnText: { color: colors.sentiment.negative, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
    // Same look as sign out, set apart a little: deleting is the one action that can't be undone
    deleteBtn: {
      flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
      backgroundColor: colors.bg.secondary, padding: Spacing.md, marginTop: Spacing.md,
      borderRadius: BorderRadius.md, borderWidth: 1, borderColor: colors.sentiment.negative + '40',
    },
  });
