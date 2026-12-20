import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ImageBackground,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ThemeColors } from '../../constants/colors';
import { BorderRadius, FontSize, FontWeight, Spacing } from '../../constants/layout';
import { useThemedStyles } from '../../hooks/useTheme';

interface AuthScreenProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Links under the form ("Create one", "Back to sign in", ...) */
  footer?: React.ReactNode;
}

/** Shared frame of the sign-in, sign-up, verification and password-reset screens. */
export function AuthScreen({ title, subtitle, children, footer }: AuthScreenProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <ImageBackground
      source={require('../../../assets/bg.png')}
      style={styles.bgImage}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.screen}>
        <View style={styles.overlay} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Image
                source={require('../../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>

            <View style={styles.form}>{children}</View>

            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    bgImage: { flex: 1, width: '100%', height: '100%' },
    screen: { flex: 1, backgroundColor: 'transparent' },
    overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.surface.authOverlay },
    scroll: {
      flexGrow: 1,
      paddingHorizontal: Spacing.lg,
      justifyContent: 'center',
      paddingVertical: Spacing.xxxl,
    },
    header: { alignItems: 'center', marginBottom: Spacing.xxl },
    logo: { width: 72, height: 72, borderRadius: BorderRadius.lg, marginBottom: Spacing.md },
    title: {
      fontSize: FontSize.xxxl,
      fontWeight: FontWeight.bold,
      color: colors.text.primary,
      marginBottom: Spacing.xs,
      textAlign: 'center',
    },
    subtitle: { fontSize: FontSize.md, color: colors.text.secondary, textAlign: 'center' },
    form: { gap: Spacing.xs },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: Spacing.xl,
    },
  });

const createFooterStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    text: { color: colors.text.secondary, fontSize: FontSize.md },
    link: { color: colors.accent.text, fontSize: FontSize.md, fontWeight: FontWeight.semibold },
  });

/** Themed text styles for the links in an AuthScreen footer. */
export function useAuthFooterStyles() {
  return useThemedStyles(createFooterStyles);
}
