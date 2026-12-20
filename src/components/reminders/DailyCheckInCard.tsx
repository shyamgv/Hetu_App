import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useShallow } from 'zustand/react/shallow';
import { useDailyCheckInStore } from '../../store/dailyCheckIn.store';
import { formatCheckInTime } from '../../services/dailyCheckIn';
import { CheckInTimeModal, showNotificationsDeniedAlert } from './CheckInTimeModal';
import { PressableScale } from '../ui/PressableScale';
import { showToast } from '../ui/Toast';
import { haptic } from '../../utils/haptics';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useTheme, useThemedStyles } from '../../hooks/useTheme';

/**
 * Soft, dismissible nudge card shown on Home after the user has had at least one
 * conversation. Dismissing hides it here while keeping the setting in Profile.
 */
export function DailyCheckInCard() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { loaded, enabled, promptDismissed, hour, minute, enable, dismissPrompt } =
    useDailyCheckInStore(
      useShallow((s) => ({
        loaded: s.loaded,
        enabled: s.enabled,
        promptDismissed: s.promptDismissed,
        hour: s.hour,
        minute: s.minute,
        enable: s.enable,
        dismissPrompt: s.dismissPrompt,
      }))
    );
  const [pickerVisible, setPickerVisible] = useState(false);

  if (!loaded || enabled || promptDismissed) return null;

  async function handleConfirm(selectedHour: number, selectedMinute: number) {
    const result = await enable(selectedHour, selectedMinute);
    setPickerVisible(false);
    if (result.ok) {
      haptic.success();
      showToast(`Daily check-in set for ${formatCheckInTime(selectedHour, selectedMinute)}`, 'success');
    } else if (result.reason === 'denied') {
      showNotificationsDeniedAlert(result.canAskAgain);
    } else {
      haptic.error();
      showToast("Couldn't set your daily check-in. Please try again.", 'error');
    }
  }

  function handleDismiss() {
    haptic.light();
    dismissPrompt();
  }

  return (
    <>
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.iconBadge}>
            <Ionicons name="notifications-outline" size={20} color={colors.accent.icon} />
          </View>
          <View style={styles.copy}>
            <Text style={styles.title}>A gentle daily check-in?</Text>
            <Text style={styles.subtitle}>
              One quiet nudge a day at a time you pick — private, offline, and easy to change in Profile.
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleDismiss}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Dismiss daily check-in reminder"
          >
            <Ionicons name="close" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        </View>

        <View style={styles.actions}>
          <PressableScale
            style={styles.primaryBtn}
            scaleTo={0.97}
            onPress={() => {
              haptic.light();
              setPickerVisible(true);
            }}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>Choose a time</Text>
          </PressableScale>
          <TouchableOpacity onPress={handleDismiss} style={styles.laterBtn} accessibilityRole="button">
            <Text style={styles.laterText}>Not now</Text>
          </TouchableOpacity>
        </View>
      </View>

      <CheckInTimeModal
        visible={pickerVisible}
        initialHour={hour}
        initialMinute={minute}
        onConfirm={handleConfirm}
        onClose={() => setPickerVisible(false)}
      />
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.bg.secondary,
      borderRadius: BorderRadius.lg,
      borderWidth: 1,
      borderColor: colors.accent.softBorder,
      padding: Spacing.md,
      marginBottom: Spacing.xl,
      gap: Spacing.md,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: Spacing.sm,
    },
    iconBadge: {
      width: 36,
      height: 36,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.accent.softBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    copy: {
      flex: 1,
      gap: 3,
    },
    title: {
      fontSize: FontSize.md,
      fontWeight: FontWeight.semibold,
      color: colors.text.primary,
    },
    subtitle: {
      fontSize: FontSize.sm,
      color: colors.text.secondary,
      lineHeight: 19,
    },
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.md,
    },
    primaryBtn: {
      backgroundColor: colors.teal[600],
      paddingVertical: Spacing.sm + 2,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
    },
    primaryText: {
      color: colors.white,
      fontSize: FontSize.sm,
      fontWeight: FontWeight.semibold,
    },
    laterBtn: {
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.xs,
    },
    laterText: {
      color: colors.text.tertiary,
      fontSize: FontSize.sm,
      fontWeight: FontWeight.medium,
    },
  });
