import { Redirect, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LoadingState } from '@/components/screen-state';
import { colors } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';

export default function GateLayout() {
  const { status, isGateOfficer } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.container}>
        <LoadingState message="Memeriksa sesi..." />
      </View>
    );
  }

  if (status !== 'authenticated' || !isGateOfficer) {
    return <Redirect href="/login" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
});
