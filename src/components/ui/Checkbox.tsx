import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ThemeColors } from '../../constants/colors';
import { FontSize, Spacing } from '../../constants/layout';
import { useTheme, useThemedStyles } from '../../hooks/useTheme';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** A labelled tick box. The whole row is the tap target. */
export function Checkbox({ label, checked, onChange, disabled = false }: CheckboxProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={() => onChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={label}
      style={[styles.row, disabled && styles.disabled]}
    >
      <Ionicons
        name={checked ? 'checkbox' : 'square-outline'}
        size={26}
        color={checked ? colors.accent.icon : colors.text.secondary}
      />
      <Text style={styles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
    disabled: { opacity: 0.5 },
    label: { flex: 1, color: colors.text.primary, fontSize: FontSize.sm, lineHeight: 19, paddingTop: 3 },
  });
