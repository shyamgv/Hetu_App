import React, { useEffect, useState } from 'react';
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
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CHECKIN_PRESETS, formatCheckInTime } from '../../services/dailyCheckIn';
import { PressableScale } from '../ui/PressableScale';
import { haptic } from '../../utils/haptics';
import { Colors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';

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

export function CheckInTimeModal({
  visible,
  initialHour,
  initialMinute,
  confirmLabel,
  saveOnly = false,
  onConfirm,
  onClose,
}: CheckInTimeModalProps) {
  const insets = useSafeAreaInsets();
  const [hour, setHour] = useState(initialHour);
  const [minute, setMinute] = useState(initialMinute);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setHour(initialHour);
      setMinute(initialMinute);
      setSaving(false);
    }
  }, [visible, initialHour, initialMinute]);

  const { hour12, isPM } = to12Hour(hour);

  function stepHour(delta: number) {
    haptic.selection();
    setHour((h) => (h + delta + 24) % 24);
  }

  function stepMinute(delta: number) {
    haptic.selection();
    setMinute((m) => {
      const snapped = m % 5 === 0 ? m : Math.round(m / 5) * 5;
      return (snapped + delta + 60) % 60;
    });
  }

  function setPeriod(pm: boolean) {
    if (pm === isPM) return;
    haptic.selection();
    setHour(to24Hour(hour12, pm));
  }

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

  if (!visible) return null;

  const formatted = formatCheckInTime(hour, minute);
  const buttonText = confirmLabel ?? (saveOnly ? `Save ${formatted}` : `Set for ${formatted}`);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <Animated.View
        entering={SlideInDown.springify().damping(22)}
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
              <PressableScale
                key={preset.id}
                scaleTo={0.96}
                style={[styles.presetChip, active && styles.presetChipActive]}
                onPress={() => selectPreset(preset.hour, preset.minute)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={preset.icon}
                  size={15}
                  color={active ? Colors.teal[300] : Colors.text.tertiary}
                />
                <View>
                  <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>
                    {preset.label}
                  </Text>
                  <Text style={[styles.presetTime, active && styles.presetTimeActive]}>
                    {formatCheckInTime(preset.hour, preset.minute)}
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>

        {/* Fine-tune steppers */}
        <View style={styles.pickerRow}>
          <StepperColumn
            label="Hour"
            value={String(hour12)}
            onUp={() => stepHour(1)}
            onDown={() => stepHour(-1)}
          />
          <Text style={styles.colon}>:</Text>
          <StepperColumn
            label="Minute"
            value={String(minute).padStart(2, '0')}
            onUp={() => stepMinute(5)}
            onDown={() => stepMinute(-5)}
          />
          <View style={styles.periodCol}>
            <Pressable
              style={[styles.periodBtn, !isPM && styles.periodBtnActive]}
              onPress={() => setPeriod(false)}
              accessibilityRole="button"
              accessibilityState={{ selected: !isPM }}
            >
              <Text style={[styles.periodText, !isPM && styles.periodTextActive]}>AM</Text>
            </Pressable>
            <Pressable
              style={[styles.periodBtn, isPM && styles.periodBtnActive]}
              onPress={() => setPeriod(true)}
              accessibilityRole="button"
              accessibilityState={{ selected: isPM }}
            >
              <Text style={[styles.periodText, isPM && styles.periodTextActive]}>PM</Text>
            </Pressable>
          </View>
        </View>

        <PressableScale
          style={[styles.confirmBtn, saving && styles.confirmBtnDisabled]}
          onPress={handleConfirm}
          disabled={saving}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.confirmText}>{buttonText}</Text>
          )}
        </PressableScale>

        <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button">
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

function StepperColumn({
  label,
  value,
  onUp,
  onDown,
}: {
  label: string;
  value: string;
  onUp: () => void;
  onDown: () => void;
}) {
  return (
    <View style={styles.stepperCol}>
      <PressableScale
        scaleTo={0.9}
        style={styles.stepBtn}
        onPress={onUp}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
      >
        <Ionicons name="chevron-up" size={20} color={Colors.teal[300]} />
      </PressableScale>
      <View style={styles.valueBox}>
        <Text style={styles.valueText}>{value}</Text>
      </View>
      <PressableScale
        scaleTo={0.9}
        style={styles.stepBtn}
        onPress={onDown}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
      >
        <Ionicons name="chevron-down" size={20} color={Colors.teal[300]} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  card: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.bg.secondary,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    borderTopWidth: 1,
    borderColor: Colors.bg.border,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    alignItems: 'center',
    gap: Spacing.md,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.bg.border,
    marginBottom: Spacing.xs,
  },
  title: {
    fontSize: FontSize.xl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
  },
  subtitle: {
    fontSize: FontSize.sm,
    color: Colors.text.secondary,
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
    backgroundColor: Colors.bg.tertiary,
    borderWidth: 1,
    borderColor: Colors.bg.border,
  },
  presetChipActive: {
    backgroundColor: Colors.teal[600] + '28',
    borderColor: Colors.teal[500],
  },
  presetLabel: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.text.primary,
  },
  presetLabelActive: {
    color: Colors.teal[200],
  },
  presetTime: {
    fontSize: FontSize.xs,
    color: Colors.text.tertiary,
    marginTop: 1,
  },
  presetTimeActive: {
    color: Colors.teal[300],
  },

  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.bg.primary,
    borderWidth: 1,
    borderColor: Colors.bg.border,
  },
  stepperCol: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  stepBtn: {
    width: 48,
    height: 36,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.bg.tertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  valueBox: {
    minWidth: 56,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  valueText: {
    fontSize: FontSize.xxxl,
    fontWeight: FontWeight.bold,
    color: Colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  colon: {
    fontSize: FontSize.xxxl,
    fontWeight: FontWeight.bold,
    color: Colors.text.tertiary,
    marginBottom: 4,
  },
  periodCol: {
    gap: Spacing.xs,
    marginLeft: Spacing.xs,
  },
  periodBtn: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.bg.tertiary,
    borderWidth: 1,
    borderColor: Colors.bg.border,
    alignItems: 'center',
  },
  periodBtnActive: {
    backgroundColor: Colors.teal[600],
    borderColor: Colors.teal[500],
  },
  periodText: {
    fontSize: FontSize.sm,
    fontWeight: FontWeight.semibold,
    color: Colors.text.secondary,
  },
  periodTextActive: {
    color: Colors.white,
  },

  confirmBtn: {
    width: '100%',
    backgroundColor: Colors.teal[600],
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  confirmBtnDisabled: {
    opacity: 0.6,
  },
  confirmText: {
    color: Colors.white,
    fontWeight: FontWeight.bold,
    fontSize: FontSize.md,
  },
  cancelText: {
    color: Colors.text.tertiary,
    fontSize: FontSize.md,
    paddingVertical: Spacing.xs,
  },
});
