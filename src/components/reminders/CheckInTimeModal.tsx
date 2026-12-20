import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CHECKIN_PRESETS, formatCheckInTime } from '../../services/dailyCheckIn';
import { TimeWheelPicker } from './TimeWheelPicker';
import { PressableScale } from '../ui/PressableScale';
import { haptic } from '../../utils/haptics';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useTheme, useThemedStyles } from '../../hooks/useTheme';

// Short, plain slide up: no spring, so the sheet opens calmly without shaking or bouncing
const sheetEntering = SlideInDown.duration(220).easing(Easing.out(Easing.cubic));

interface CheckInTimeModalProps {
  visible: boolean;
  initialHour: number;
  initialMinute: number;
  confirmLabel?: string;
  /** When true, the button reads "Save <time>" (used when reminders are currently off). */
  saveOnly?: boolean;
  onConfirm: (hour: number, minute: number) => Promise<void> | void;
  onClose: () => void;
}

/** Shared alert when OS notification permission is denied. */
export function showNotificationsDeniedAlert(canAskAgain: boolean): void {
  if (canAskAgain) {
    Alert.alert(
      'Notifications are off',
      'You can turn on your daily check-in anytime from your Profile.'
    );
    return;
  }
  Alert.alert(
    'Allow notifications in Settings',
    'Notifications are disabled for Hetu in your device settings. Turn them on to receive your daily check-in.',
    [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]
  );
}

function to12Hour(hour24: number): { hour12: number; isPM: boolean } {
  const isPM = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour12, isPM };
}

function to24Hour(hour12: number, isPM: boolean): number {
  if (isPM) return hour12 === 12 ? 12 : hour12 + 12;
  return hour12 === 12 ? 0 : hour12;
}

export function CheckInTimeModal(props: CheckInTimeModalProps) {
  if (!props.visible) return null;
  return <CheckInTimeModalContent {...props} />;
}

function CheckInTimeModalContent({
  initialHour,
  initialMinute,
  confirmLabel,
  saveOnly = false,
  onConfirm,
  onClose,
}: CheckInTimeModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const [saving, setSaving] = useState(false);

  const { hour12, isPM } = to12Hour(hour);

  const handleHour12Change = useCallback((nextHour12: number) => {
    setHour((prev) => to24Hour(nextHour12, prev >= 12));
  }, []);

  const handleMinuteChange = useCallback((nextMinute: number) => {
    setMinute(nextMinute);
  }, []);

  const handlePeriodChange = useCallback((pm: boolean) => {
    setHour((prev) => {
      const current = to12Hour(prev);
      if (current.isPM === pm) return prev;
      haptic.selection();
      return to24Hour(current.hour12, pm);
    });
  }, []);

  function selectPreset(presetHour: number, presetMinute: number) {
    haptic.selection();
    setHour(presetHour);
    setMinute(presetMinute);
  }

  async function handleConfirm() {
    if (saving) return;
    setSaving(true);
    try {
      await onConfirm(hour, minute);
    } catch (e) {
      console.warn('[CheckInTimeModal] Failed to confirm time:', e);
    } finally {
      setSaving(false);
    }
  }

  const formatted = formatCheckInTime(hour, minute);
  const buttonText = confirmLabel ?? (saveOnly ? `Save ${formatted}` : `Set for ${formatted}`);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        entering={sheetEntering}
        style={[styles.card, { paddingBottom: insets.bottom + Spacing.lg }]}
      >
        <View style={styles.handle} />
        <Text style={styles.title}>Daily check-in time</Text>
        <Text style={styles.subtitle}>
          One calm reminder each day in your local time. Never shows private details on your lock screen.
        </Text>

        {/* Quick presets */}
        <View style={styles.presets}>
          {CHECKIN_PRESETS.map((preset) => {
            const active = hour === preset.hour && minute === preset.minute;
            return (
              <Pressable
                key={preset.id}
                style={({ pressed }) => [
                  styles.presetChip,
                  active && styles.presetChipActive,
                  pressed && styles.presetChipPressed,
                ]}
                onPress={() => selectPreset(preset.hour, preset.minute)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={preset.icon}
                  size={15}
                  color={active ? colors.accent.icon : colors.text.tertiary}
                />
                <View>
                  <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>
                    {preset.label}
                  </Text>
                  <Text style={[styles.presetTime, active && styles.presetTimeActive]}>
                    {formatCheckInTime(preset.hour, preset.minute)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Responsive wheel time picker */}
        <TimeWheelPicker
          hour12={hour12}
          minute={minute}
          isPM={isPM}
          onHour12Change={handleHour12Change}
          onMinuteChange={handleMinuteChange}
          onPeriodChange={handlePeriodChange}
        />

        <PressableScale
          style={[styles.confirmBtn, saving && styles.confirmBtnDisabled]}
          onPress={handleConfirm}
          disabled={saving}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.confirmText}>{buttonText}</Text>
          )}
        </PressableScale>

        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button">
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: colors.surface.backdrop,
    },
    card: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.bg.secondary,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      borderTopWidth: 1,
      borderColor: colors.bg.border,
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.sm,
      alignItems: 'center',
      gap: Spacing.md,
    },
    handle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.bg.border,
      marginBottom: Spacing.xs,
    },
    title: {
      fontSize: FontSize.xl,
      fontWeight: FontWeight.bold,
      color: colors.text.primary,
    },
    subtitle: {
      fontSize: FontSize.sm,
      color: colors.text.secondary,
      textAlign: 'center',
      lineHeight: 20,
      paddingHorizontal: Spacing.sm,
    },

    presets: {
      width: '100%',
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: Spacing.sm,
    },
    presetChip: {
      width: '48%',
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.sm,
      paddingVertical: Spacing.sm + 2,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.bg.tertiary,
      borderWidth: 1,
      borderColor: colors.bg.border,
    },
    presetChipActive: {
      backgroundColor: colors.accent.softBg,
      borderColor: colors.teal[500],
    },
    presetChipPressed: {
      opacity: 0.8,
    },
    presetLabel: {
      fontSize: FontSize.sm,
      fontWeight: FontWeight.semibold,
      color: colors.text.primary,
    },
    presetLabelActive: {
      color: colors.accent.textStrong,
    },
    presetTime: {
      fontSize: FontSize.xs,
      color: colors.text.tertiary,
      marginTop: 1,
    },
    presetTimeActive: {
      color: colors.accent.text,
    },

    confirmBtn: {
      width: '100%',
      backgroundColor: colors.teal[600],
      paddingVertical: Spacing.md,
      borderRadius: BorderRadius.md,
      alignItems: 'center',
      marginTop: Spacing.xs,
    },
    confirmBtnDisabled: {
      opacity: 0.6,
    },
    confirmText: {
      color: colors.white,
      fontWeight: FontWeight.bold,
      fontSize: FontSize.md,
    },
    cancelText: {
      color: colors.text.tertiary,
      fontSize: FontSize.md,
      paddingVertical: Spacing.xs,
    },
  });
