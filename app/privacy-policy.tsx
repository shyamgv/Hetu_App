import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PolicyDocument } from '../src/components/privacy/PolicyDocument';
import { openPrivacyPolicy } from '../src/utils/privacy';
import type { ThemeColors } from '../src/constants/colors';
import { FontSize, FontWeight, Spacing } from '../src/constants/layout';
import { useTheme, useThemedStyles } from '../src/hooks/useTheme';

/** The privacy policy for reading again later (Profile → Privacy Policy). Nothing to accept here. */
export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={openPrivacyPolicy} accessibilityRole="link" style={styles.webLink}>
          <Text style={styles.webLinkText}>View on website</Text>
          <Ionicons name="open-outline" size={16} color={colors.accent.icon} />
        </TouchableOpacity>
      </View>
      <PolicyDocument />
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg.primary },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: Spacing.lg,
      paddingTop: Spacing.sm,
    },
    webLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
    webLinkText: { color: colors.accent.text, fontSize: FontSize.sm, fontWeight: FontWeight.semibold },
  });
