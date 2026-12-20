import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, Alert, ActivityIndicator, Switch, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/auth.store';
import { useProfileStore } from '../../src/store/profile.store';
import { useUsageStore } from '../../src/store/usage.store';
import { useDailyCheckInStore } from '../../src/store/dailyCheckIn.store';
import { formatCheckInTime } from '../../src/services/dailyCheckIn';
import {
  CheckInTimeModal,
  showNotificationsDeniedAlert,
} from '../../src/components/reminders/CheckInTimeModal';
import { UsageMeter } from '../../src/components/usage/UsageMeter';
import { showToast } from '../../src/components/ui/Toast';
import { haptic } from '../../src/utils/haptics';
import { getErrorMessage } from '../../src/utils/errors';
import { Colors } from '../../src/constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../src/constants/layout';

export default function ProfileScreen() {
  const router = useRouter();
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
              {profile.occupation && <InfoRow icon="briefcase-outline" label="Occupation" value={profile.occupation} />}
              {profile.location && <InfoRow icon="location-outline" label="Location" value={profile.location} />}
              {profile.education && <InfoRow icon="school-outline" label="Education" value={profile.education} />}
              {profile.age && <InfoRow icon="calendar-outline" label="Age" value={String(profile.age)} />}
              {profile.hobbies && profile.hobbies.length > 0 && (
                <InfoRow icon="heart-outline" label="Hobbies" value={profile.hobbies.join(', ')} />
              )}
              {profile.bio && <InfoRow icon="document-text-outline" label="About" value={profile.bio} />}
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

        {/* Daily check-in reminder */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily check-in</Text>
          <View style={styles.card}>
            <View style={styles.settingRow}>
              <View style={styles.settingIcon}>
                <Ionicons name="notifications-outline" size={18} color={Colors.teal[400]} />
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
                trackColor={{ false: Colors.bg.border, true: Colors.teal[600] }}
                thumbColor={Colors.white}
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
              <Ionicons name="time-outline" size={18} color={Colors.teal[400]} />
              <Text style={styles.timeLabel}>Reminder time</Text>
              <Text style={styles.timeValue}>{formatCheckInTime(checkInHour, checkInMinute)}</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.text.tertiary} />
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
            <Ionicons name="shield-checkmark-outline" size={20} color={Colors.teal[400]} />
            <Text style={styles.linkBtnText}>Privacy Policy</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.text.tertiary} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={20} color={Colors.sentiment.negative} />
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
              <ActivityIndicator size="small" color={Colors.sentiment.negative} />
            ) : (
              <Ionicons name="trash-outline" size={20} color={Colors.sentiment.negative} />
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

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon as never} size={16} color={Colors.teal[400]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.primary },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxxl },

  header: { alignItems: 'center', marginBottom: Spacing.xl },
  avatar: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.teal[600], alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
    shadowColor: Colors.teal[500], shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 8,
  },
  avatarText: { fontSize: 40, fontWeight: FontWeight.bold, color: Colors.white },
  name: { fontSize: FontSize.xxl, fontWeight: FontWeight.bold, color: Colors.text.primary },
  email: { fontSize: FontSize.sm, color: Colors.text.secondary, marginTop: 4 },

  section: { marginBottom: Spacing.xl },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: FontWeight.bold, color: Colors.text.primary, marginBottom: Spacing.md },

  card: {
    borderRadius: BorderRadius.lg, padding: Spacing.lg,
    borderWidth: 1, borderColor: Colors.bg.border,
    backgroundColor: Colors.bg.secondary,
  },

  infoRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1, borderBottomColor: Colors.bg.border,
  },
  infoLabel: { fontSize: FontSize.xs, color: Colors.text.tertiary, marginBottom: 2 },
  infoValue: { fontSize: FontSize.md, color: Colors.text.primary },

  settingRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.bg.border,
  },
  settingIcon: {
    width: 34, height: 34, borderRadius: BorderRadius.sm,
    backgroundColor: Colors.teal[600] + '26',
    alignItems: 'center', justifyContent: 'center',
  },
  settingLabel: { fontSize: FontSize.md, color: Colors.text.primary, fontWeight: FontWeight.semibold },
  settingSub: { fontSize: FontSize.xs, color: Colors.text.secondary, marginTop: 2 },
  openSettingsLink: {
    fontSize: FontSize.xs,
    color: Colors.teal[400],
    fontWeight: FontWeight.semibold,
    marginTop: Spacing.xs,
  },
  timeRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingTop: Spacing.md,
  },
  timeLabel: { flex: 1, fontSize: FontSize.md, color: Colors.text.primary },
  timeValue: { fontSize: FontSize.sm, color: Colors.teal[300], fontWeight: FontWeight.semibold },

  linkBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md, marginBottom: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.bg.border,
  },
  linkBtnText: { flex: 1, color: Colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.semibold },

  dangerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.sentiment.negative + '40',
  },
  dangerBtnText: { color: Colors.sentiment.negative, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  // Same look as sign out, set apart a little: deleting is the one action that can't be undone
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.bg.secondary, padding: Spacing.md, marginTop: Spacing.md,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.sentiment.negative + '40',
  },
});
