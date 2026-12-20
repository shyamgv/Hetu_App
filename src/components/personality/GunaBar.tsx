import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useTheme, useThemedStyles } from '../../hooks/useTheme';

interface GunaBarProps {
  sattva: number; // 0–100 stored as int (raw * 100 in DB)
  rajas: number;
  tamas: number;
  showLabels?: boolean;
  compact?: boolean;
}

function normalizeGuna(val: number): number {
  // Backend stores as int (0–10000), display as 0–100%
  // If val > 100, assume it's stored * 100
  return val > 100 ? val / 100 : val;
}

export function GunaBar({ sattva, rajas, tamas, showLabels = true, compact = false }: GunaBarProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const s = normalizeGuna(sattva);
  const r = normalizeGuna(rajas);
  const t = normalizeGuna(tamas);
  const total = s + r + t || 1; // avoid divide by zero

  const sW = (s / total) * 100;
  const rW = (r / total) * 100;
  const tW = (t / total) * 100;

  const barH = compact ? 6 : 10;

  return (
    <View style={styles.container}>
      {/* Stacked bar */}
      <View style={[styles.track, { height: barH }]}>
        <View style={[styles.segment, { width: `${sW}%`, backgroundColor: colors.sattva.main }]} />
        <View style={[styles.segment, { width: `${rW}%`, backgroundColor: colors.rajas.main }]} />
        <View style={[styles.segment, { width: `${tW}%`, backgroundColor: colors.tamas.main }]} />
      </View>

      {showLabels && (
        <View style={styles.labels}>
          <GunaLabel name="Sattva" value={s} color={colors.sattva.main} styles={styles} />
          <GunaLabel name="Rajas"  value={r} color={colors.rajas.main} styles={styles} />
          <GunaLabel name="Tamas"  value={t} color={colors.tamas.main} styles={styles} />
        </View>
      )}
    </View>
  );
}

function GunaLabel({
  name,
  value,
  color,
  styles,
}: {
  name: string;
  value: number;
  color: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.labelRow}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.labelName}>{name}</Text>
      <Text style={[styles.labelValue, { color }]}>{Math.round(value)}%</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      width: '100%',
    },
    track: {
      flexDirection: 'row',
      borderRadius: BorderRadius.full,
      overflow: 'hidden',
      backgroundColor: colors.bg.border,
    },
    segment: {
      height: '100%',
    },
    labels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: Spacing.sm,
    },
    labelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    labelName: {
      fontSize: FontSize.xs,
      color: colors.text.secondary,
    },
    labelValue: {
      fontSize: FontSize.xs,
      fontWeight: FontWeight.semibold,
    },
  });
