import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ThemeColors } from '../../constants/colors';
import { FontSize, Spacing } from '../../constants/layout';
import { useThemedStyles } from '../../hooks/useTheme';

/** A line with "or" in the middle, between "Continue with Google" and the email form. */
export function OrDivider() {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.row}>
      <View style={styles.line} />
      <Text style={styles.text}>or</Text>
      <View style={styles.line} />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginVertical: Spacing.lg },
    line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.bg.border },
    text: { color: colors.text.tertiary, fontSize: FontSize.sm },
  });
