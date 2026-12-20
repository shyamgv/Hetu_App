import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useTheme, useThemedStyles } from '../../hooks/useTheme';
import type { ChatMessage } from '../../store/chat.store';
import { haptic } from '../../utils/haptics';
import { showToast } from '../ui/Toast';

// A short, plain slide up: no spring, so the sheet doesn't bounce before it settles
const sheetEntering = SlideInDown.duration(180).easing(Easing.out(Easing.cubic));

interface MessageActionsSheetProps {
  /** The long-pressed message; null when closed */
  message: ChatMessage | null;
  canEdit: boolean;
  onEdit: (message: ChatMessage) => void;
  onClose: () => void;
}

/**
 * What a long-press on a message opens: copy it, select part of it, or edit it. "Select
 * text" shows the message on its own sheet, where the system's text selection works.
 */
export function MessageActionsSheet({ message, canEdit, onEdit, onClose }: MessageActionsSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<'menu' | 'select'>('menu');

  useEffect(() => {
    if (message) setMode('menu');
  }, [message]);

  if (!message) return null;

  async function copy() {
    await Clipboard.setStringAsync(message!.content);
    haptic.success();
    onClose();
    showToast('Copied to clipboard', 'success');
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />

      {mode === 'menu' ? (
        <Animated.View
          entering={sheetEntering}
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}
        >
          <View style={styles.handle} />
          <Text style={styles.preview} numberOfLines={3}>
            {message.content}
          </Text>
          <Action icon="copy-outline" label="Copy" onPress={copy} styles={styles} colors={colors} />
          <Action icon="text-outline" label="Select text" onPress={() => setMode('select')} styles={styles} colors={colors} />
          {canEdit && (
            <Action
              icon="pencil-outline"
              label="Edit"
              onPress={() => {
                onClose();
                onEdit(message);
              }}
              styles={styles}
              colors={colors}
            />
          )}
        </Animated.View>
      ) : (
        <Animated.View
          entering={sheetEntering}
          style={[styles.sheet, styles.selectSheet, { paddingBottom: insets.bottom + Spacing.md, marginTop: insets.top + Spacing.xxl }]}
        >
          <View style={styles.selectHeader}>
            <Text style={styles.selectTitle}>Select text</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Done">
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.selectBody}>
            <SelectableText text={message.content} styles={styles} colors={colors} />
          </ScrollView>
        </Animated.View>
      )}
    </Modal>
  );
}

/**
 * Text the user can select part of. Android's selectable Text supports that; on iOS it only
 * offers to copy everything, so a read-only text view is used there instead.
 */
function SelectableText({
  text,
  styles,
  colors,
}: {
  text: string;
  styles: ReturnType<typeof createStyles>;
  colors: ThemeColors;
}) {
  if (Platform.OS === 'ios') {
    return (
      <TextInput
        value={text}
        editable={false}
        multiline
        scrollEnabled={false}
        style={styles.selectText}
      />
    );
  }
  return (
    <Text selectable selectionColor={colors.accent.icon} style={styles.selectText}>
      {text}
    </Text>
  );
}

function Action({
  icon,
  label,
  onPress,
  styles,
  colors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  colors: ThemeColors;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={20} color={colors.text.primary} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.surface.sheetBackdrop },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.bg.secondary,
      borderTopLeftRadius: BorderRadius.xl,
      borderTopRightRadius: BorderRadius.xl,
      paddingHorizontal: Spacing.md,
      paddingTop: Spacing.sm,
    },
    handle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.bg.border,
      marginBottom: Spacing.md,
    },
    preview: {
      color: colors.text.secondary,
      fontSize: FontSize.sm,
      lineHeight: 19,
      paddingHorizontal: Spacing.sm,
      marginBottom: Spacing.sm,
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: Spacing.md,
      paddingVertical: Spacing.md,
      paddingHorizontal: Spacing.sm,
      borderRadius: BorderRadius.md,
    },
    actionPressed: { backgroundColor: colors.bg.tertiary },
    actionLabel: { color: colors.text.primary, fontSize: FontSize.md, fontWeight: FontWeight.medium },

    selectSheet: { top: 0 },
    selectHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.sm,
      paddingVertical: Spacing.sm,
    },
    selectTitle: { color: colors.text.primary, fontSize: FontSize.lg, fontWeight: FontWeight.semibold },
    done: { color: colors.accent.text, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
    selectBody: { padding: Spacing.sm, paddingBottom: Spacing.xl },
    selectText: {
      color: colors.text.primary,
      fontSize: FontSize.md,
      lineHeight: 22,
      padding: 0,
    },
  });
