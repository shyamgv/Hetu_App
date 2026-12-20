import { Stack } from 'expo-router';
import { useRequireAuth } from '../../src/hooks/useRequireAuth';
import { useTheme } from '../../src/hooks/useTheme';

export default function OnboardingLayout() {
  useRequireAuth();
  const { colors } = useTheme();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg.primary } }} />
  );
}
