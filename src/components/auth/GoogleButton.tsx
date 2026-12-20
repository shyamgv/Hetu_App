import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useThemedStyles } from '../../hooks/useTheme';

interface GoogleButtonProps {
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

/** "Continue with Google": white pill with the Google "G", subtly bordered in light mode. */
export function GoogleButton({
  onPress,
  loading = false,
  disabled = false,
  label = 'Continue with Google',
}: GoogleButtonProps) {
  const styles = useThemedStyles(createStyles);
  const inactive = loading || disabled;
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={inactive}
      style={[styles.button, inactive && styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive }}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#1F1F1F" />
      ) : (
        <View style={styles.content}>
          <Ionicons name="logo-google" size={20} color="#4285F4" />
          <Text style={styles.label}>{label}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (colors: ThemeColors, isDark: boolean) =>
  StyleSheet.create({
    button: {
      height: 52,
      width: '100%',
      borderRadius: BorderRadius.md,
      backgroundColor: '#FFFFFF',
      borderWidth: isDark ? 0 : 1,
      borderColor: colors.bg.border,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: Spacing.lg,
    },
    disabled: { opacity: 0.45 },
    content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    label: { color: '#1F1F1F', fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  });
