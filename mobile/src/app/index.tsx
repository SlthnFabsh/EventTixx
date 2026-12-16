import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LoadingState } from '@/components/screen-state';
import { colors } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';

export default function IndexScreen() {
  const { status, isGateOfficer } = useAuth();

  if (status === 'loading') {
    return (
      <View style={styles.container}>
        <LoadingState message="Memeriksa sesi..." />
      </View>
    );
  }

  if (status === 'authenticated' && isGateOfficer) {
    return <Redirect href="/events" />;
  }

  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
});
