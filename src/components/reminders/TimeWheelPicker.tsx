import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { haptic } from '../../utils/haptics';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useThemedStyles } from '../../hooks/useTheme';

const ITEM_HEIGHT = 48;
const VISIBLE_ROWS = 3;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS;

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

const formatHour = (h: number) => String(h);
const formatMinute = (m: number) => String(m).padStart(2, '0');

interface TimeWheelPickerProps {
  /** 1–12 */
  hour12: number;
  /** 0–59 */
  minute: number;
  isPM: boolean;
  onHour12Change: (hour12: number) => void;
  onMinuteChange: (minute: number) => void;
  onPeriodChange: (isPM: boolean) => void;
}

/**
 * Smooth, native-scrolling 12-hour wheel time picker with an AM/PM toggle.
 * Supports flicking, dragging, and direct tapping on adjacent values with live updates.
 */
export function TimeWheelPicker({
  hour12,
  minute,
  isPM,
  onHour12Change,
  onMinuteChange,
  onPeriodChange,
}: TimeWheelPickerProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <View style={styles.container}>
      <View style={styles.wheelsGroup}>
        {/* Shared center highlight band behind Hour : Minute */}
        <View style={styles.selectionBand} pointerEvents="none" />

        <WheelColumn
          values={HOURS_12}
          value={hour12}
          formatValue={formatHour}
          onChange={onHour12Change}
          accessibilityLabel="Hour"
          cycles={5}
          width={68}
        />

        <Text style={styles.colon} accessibilityElementsHidden>
          :
        </Text>

        <WheelColumn
          values={MINUTES_60}
          value={minute}
          formatValue={formatMinute}
          onChange={onMinuteChange}
          accessibilityLabel="Minute"
          cycles={3}
          width={68}
        />
      </View>

      <View style={styles.periodCol}>
        <Pressable
          style={({ pressed }) => [
            styles.periodBtn,
            !isPM && styles.periodBtnActive,
            pressed && styles.periodBtnPressed,
          ]}
          onPress={() => onPeriodChange(false)}
          accessibilityRole="button"
          accessibilityLabel="AM"
          accessibilityState={{ selected: !isPM }}
        >
          <Text style={[styles.periodText, !isPM && styles.periodTextActive]}>AM</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.periodBtn,
            isPM && styles.periodBtnActive,
            pressed && styles.periodBtnPressed,
          ]}
          onPress={() => onPeriodChange(true)}
          accessibilityRole="button"
          accessibilityLabel="PM"
          accessibilityState={{ selected: isPM }}
        >
          <Text style={[styles.periodText, isPM && styles.periodTextActive]}>PM</Text>
        </Pressable>
      </View>
    </View>
  );
}

interface WheelRowData {
  key: string;
  value: number;
  index: number;
}

interface WheelColumnProps {
  values: readonly number[];
  value: number;
  formatValue: (val: number) => string;
  onChange: (val: number) => void;
  accessibilityLabel: string;
  cycles: number;
  width: number;
}

function WheelColumn({
  values,
  value,
  formatValue,
  onChange,
  accessibilityLabel,
  cycles,
  width,
}: WheelColumnProps) {
  const styles = useThemedStyles(createStyles);
  const count = values.length;
  const middleCycle = Math.floor(cycles / 2);
  const middleStart = middleCycle * count;
  const totalItems = count * cycles;

  const data = useMemo<WheelRowData[]>(() => {
    const rows: WheelRowData[] = new Array(totalItems);
    for (let i = 0; i < totalItems; i++) {
      rows[i] = {
        key: `${i}`,
        value: values[i % count],
        index: i,
      };
    }
    return rows;
  }, [values, count, totalItems]);

  const initialRowIndex = useMemo(() => {
    const valIdx = values.indexOf(value);
    return middleStart + (valIdx >= 0 ? valIdx : 0);
    // Intentionally computed once on mount so initialScrollIndex never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listRef = useRef<FlatList<WheelRowData>>(null);
  const selectedRef = useRef(value);
  const scrollYRef = useRef(initialRowIndex * ITEM_HEIGHT);
  const isDraggingRef = useRef(false);
  const didLayoutInitRef = useRef(false);
  const programmaticTargetRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const clearProgrammatic = useCallback(() => {
    programmaticTargetRef.current = null;
    if (programmaticTimerRef.current) {
      clearTimeout(programmaticTimerRef.current);
      programmaticTimerRef.current = null;
    }
  }, []);

  const clearSettle = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const recenterIfNeeded = useCallback(
    (snappedIndex: number) => {
      const modIndex = ((snappedIndex % count) + count) % count;
      if (snappedIndex < middleStart || snappedIndex >= middleStart + count) {
        const centeredY = (middleStart + modIndex) * ITEM_HEIGHT;
        clearProgrammatic();
        programmaticTargetRef.current = centeredY;
        scrollYRef.current = centeredY;
        listRef.current?.scrollToOffset({ offset: centeredY, animated: false });
        programmaticTimerRef.current = setTimeout(() => {
          programmaticTargetRef.current = null;
          programmaticTimerRef.current = null;
        }, 120);
      }
    },
    [count, middleStart, clearProgrammatic]
  );

  const startProgrammaticScroll = useCallback(
    (targetY: number, animated: boolean) => {
      clearProgrammatic();
      clearSettle();
      programmaticTargetRef.current = targetY;
      listRef.current?.scrollToOffset({ offset: targetY, animated });
      programmaticTimerRef.current = setTimeout(() => {
        programmaticTargetRef.current = null;
        programmaticTimerRef.current = null;
        const landedIndex = Math.max(0, Math.min(totalItems - 1, Math.round(targetY / ITEM_HEIGHT)));
        scrollYRef.current = landedIndex * ITEM_HEIGHT;
        recenterIfNeeded(landedIndex);
      }, animated ? 350 : 120);
    },
    [clearProgrammatic, clearSettle, totalItems, recenterIfNeeded]
  );

  const settle = useCallback(() => {
    clearSettle();
    if (isDraggingRef.current || programmaticTargetRef.current !== null) return;

    const rawIndex = Math.round(scrollYRef.current / ITEM_HEIGHT);
    const snappedIndex = Math.max(0, Math.min(totalItems - 1, rawIndex));
    const modIndex = snappedIndex % count;
    const finalValue = values[modIndex];

    if (finalValue !== selectedRef.current) {
      selectedRef.current = finalValue;
      haptic.selection();
      onChangeRef.current(finalValue);
    }

    const snappedY = snappedIndex * ITEM_HEIGHT;
    if (snappedIndex < middleStart || snappedIndex >= middleStart + count) {
      recenterIfNeeded(snappedIndex);
    } else if (Math.abs(scrollYRef.current - snappedY) > 0.5) {
      startProgrammaticScroll(snappedY, true);
    }
  }, [clearSettle, totalItems, count, values, middleStart, recenterIfNeeded, startProgrammaticScroll]);

  const scheduleSettle = useCallback(
    (delayMs = 140) => {
      clearSettle();
      settleTimerRef.current = setTimeout(settle, delayMs);
    },
    [clearSettle, settle]
  );

  // Sync wheel smoothly when value is changed externally (e.g. tapping a quick preset)
  useEffect(() => {
    if (value === selectedRef.current) return;
    const targetMod = values.indexOf(value);
    if (targetMod < 0) return;

    selectedRef.current = value;
    const currIdx = Math.max(
      0,
      Math.min(totalItems - 1, Math.round(scrollYRef.current / ITEM_HEIGHT))
    );
    const currMod = currIdx % count;
    const forward = (targetMod - currMod + count) % count;
    const backward = forward - count;
    const delta = Math.abs(backward) < forward ? backward : forward;

    let targetIdx = currIdx + delta;
    if (targetIdx < 0 || targetIdx >= totalItems) {
      targetIdx = middleStart + targetMod;
    }
    startProgrammaticScroll(targetIdx * ITEM_HEIGHT, true);
  }, [value, values, count, totalItems, middleStart, startProgrammaticScroll]);

  useEffect(() => {
    return () => {
      clearProgrammatic();
      clearSettle();
    };
  }, [clearProgrammatic, clearSettle]);

  const handleLayout = useCallback(() => {
    if (didLayoutInitRef.current) return;
    didLayoutInitRef.current = true;
    const targetY = initialRowIndex * ITEM_HEIGHT;
    scrollYRef.current = targetY;
    startProgrammaticScroll(targetY, false);
  }, [initialRowIndex, startProgrammaticScroll]);

  const handleScrollBeginDrag = useCallback(() => {
    didLayoutInitRef.current = true;
    isDraggingRef.current = true;
    clearProgrammatic();
    clearSettle();
  }, [clearProgrammatic, clearSettle]);

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!didLayoutInitRef.current) return;
      const y = e.nativeEvent.contentOffset.y;
      scrollYRef.current = y;

      if (programmaticTargetRef.current !== null) {
        if (Math.abs(y - programmaticTargetRef.current) < 1) {
          const targetIdx = Math.max(
            0,
            Math.min(totalItems - 1, Math.round(programmaticTargetRef.current / ITEM_HEIGHT))
          );
          clearProgrammatic();
          recenterIfNeeded(targetIdx);
        }
        return;
      }

      const rawIndex = Math.round(y / ITEM_HEIGHT);
      const clampedIndex = Math.max(0, Math.min(totalItems - 1, rawIndex));
      const nextValue = values[clampedIndex % count];

      if (nextValue !== selectedRef.current) {
        selectedRef.current = nextValue;
        haptic.selection();
        onChangeRef.current(nextValue);
      }

      if (!isDraggingRef.current) {
        scheduleSettle(140);
      }
    },
    [totalItems, values, count, clearProgrammatic, recenterIfNeeded, scheduleSettle]
  );

  const handleScrollEndDrag = useCallback(() => {
    isDraggingRef.current = false;
    scheduleSettle(140);
  }, [scheduleSettle]);

  const handleMomentumScrollEnd = useCallback(() => {
    isDraggingRef.current = false;
    scheduleSettle(40);
  }, [scheduleSettle]);

  const handlePressItem = useCallback(
    (rowIndex: number, itemValue: number) => {
      if (itemValue !== selectedRef.current) {
        selectedRef.current = itemValue;
        haptic.selection();
        onChangeRef.current(itemValue);
      }
      startProgrammaticScroll(rowIndex * ITEM_HEIGHT, true);
    },
    [startProgrammaticScroll]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<WheelRowData> | null | undefined, index: number) => ({
      length: ITEM_HEIGHT,
      offset: ITEM_HEIGHT * index,
      index,
    }),
    []
  );

  const keyExtractor = useCallback((item: WheelRowData) => item.key, []);

  const renderItem = useCallback(
    ({ item }: { item: WheelRowData }) => (
      <WheelItem
        rowIndex={item.index}
        value={item.value}
        label={formatValue(item.value)}
        selected={item.value === value}
        styles={styles}
        onPress={handlePressItem}
      />
    ),
    [formatValue, value, styles, handlePressItem]
  );

  return (
    <View
      style={[styles.wheelContainer, { width }]}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: formatValue(value) }}
    >
      <FlatList
        ref={listRef}
        data={data}
        extraData={value}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={initialRowIndex}
        initialNumToRender={9}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        bounces={false}
        overScrollMode="never"
        nestedScrollEnabled
        scrollEventThrottle={16}
        contentContainerStyle={styles.wheelContent}
        onLayout={handleLayout}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScroll={handleScroll}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
      />
    </View>
  );
}

const WheelItem = React.memo(function WheelItem({
  rowIndex,
  value,
  label,
  selected,
  styles,
  onPress,
}: {
  rowIndex: number;
  value: number;
  label: string;
  selected: boolean;
  styles: ReturnType<typeof createStyles>;
  onPress: (rowIndex: number, value: number) => void;
}) {
  return (
    <Pressable
      style={styles.wheelItem}
      onPress={() => onPress(rowIndex, value)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.wheelText, selected && styles.wheelTextSelected]}>{label}</Text>
    </Pressable>
  );
});

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: Spacing.md,
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.lg,
      backgroundColor: colors.bg.primary,
      borderWidth: 1,
      borderColor: colors.bg.border,
    },
    wheelsGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      paddingHorizontal: Spacing.xs,
    },
    selectionBand: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: ITEM_HEIGHT,
      height: ITEM_HEIGHT,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.accent.softBg,
      borderWidth: 1,
      borderColor: colors.accent.softBorder,
    },
    wheelContainer: {
      height: WHEEL_HEIGHT,
      overflow: 'hidden',
    },
    wheelContent: {
      paddingVertical: ITEM_HEIGHT,
    },
    wheelItem: {
      height: ITEM_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
    },
    wheelText: {
      fontSize: FontSize.xl,
      fontWeight: FontWeight.medium,
      color: colors.text.tertiary,
      opacity: 0.55,
      fontVariant: ['tabular-nums'],
    },
    wheelTextSelected: {
      fontSize: FontSize.xxxl,
      fontWeight: FontWeight.bold,
      color: colors.text.primary,
      opacity: 1,
    },
    colon: {
      fontSize: FontSize.xxl,
      fontWeight: FontWeight.bold,
      color: colors.accent.icon,
      marginHorizontal: Spacing.xs,
      marginBottom: 2,
    },
    periodCol: {
      gap: Spacing.sm,
    },
    periodBtn: {
      minWidth: 56,
      paddingVertical: Spacing.sm + 2,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      backgroundColor: colors.bg.tertiary,
      borderWidth: 1,
      borderColor: colors.bg.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    periodBtnActive: {
      backgroundColor: colors.teal[600],
      borderColor: colors.teal[500],
    },
    periodBtnPressed: {
      opacity: 0.85,
    },
    periodText: {
      fontSize: FontSize.sm,
      fontWeight: FontWeight.semibold,
      color: colors.text.secondary,
    },
    periodTextActive: {
      color: colors.white,
    },
  });
