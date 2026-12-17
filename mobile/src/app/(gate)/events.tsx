import { useRouter } from 'expo-router';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState, LoadingState } from '@/components/screen-state';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useGateEvents, useGateStats } from '@/features/gate/gate-hooks';
import type { GateEvent } from '@/features/gate/gate-types';
import { getErrorMessage } from '@/lib/api';
import { formatDateRange } from '@/lib/format';

function GateEventCard({ event }: { event: GateEvent }) {
  const router = useRouter();
  const { data: stats, isLoading, isError } = useGateStats(event.id);
  const statusLabel = event.status === 'ONGOING' ? 'Sedang berlangsung' : 'Aktif';

  return (
    <View style={styles.eventCard}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventStatus}>{statusLabel}</Text>
        <Text style={styles.eventTitle}>{event.title}</Text>
        <Text style={styles.eventMeta}>{event.venueName}</Text>
        <Text style={styles.eventMeta}>
          {formatDateRange(event.startAt, event.endAt)}
        </Text>
      </View>

      <View style={styles.statsRow}>
        {isLoading ? (
          <Text style={styles.statsNote}>Memuat statistik...</Text>
        ) : isError || !stats ? (
          <Text style={styles.statsNote}>Statistik belum bisa dimuat.</Text>
        ) : (
          <>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats.totalTickets}</Text>
              <Text style={styles.statLabel}>Total tiket</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats.checkedIn}</Text>
              <Text style={styles.statLabel}>Check-in</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{stats.remaining}</Text>
              <Text style={styles.statLabel}>Sisa</Text>
            </View>
          </>
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Scan tiket untuk ${event.title}`}
        onPress={() =>
          router.push({
            pathname: '/scan',
            params: { eventId: event.id },
          })
        }
        style={({ pressed }) => [
          styles.scanButton,
          pressed && styles.scanButtonPressed,
        ]}>
        <Text style={styles.scanButtonText}>Scan Tiket</Text>
      </Pressable>
    </View>
  );
}

export default function GateEventsScreen() {
  const { user, signOut } = useAuth();
  const {
    data: events,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useGateEvents();

  const confirmSignOut = () => {
    Alert.alert(
      'Keluar dari akun?',
      'Anda perlu masuk lagi untuk memindai tiket.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: () => void signOut(),
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.brandDeep}
          />
        }>
        <View style={styles.topRow}>
          <View style={styles.topRowText}>
            <Text style={styles.greeting}>Halo, {user?.name ?? 'Gate Officer'}</Text>
            <Text style={styles.title} accessibilityRole="header">
              Pilih Event
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun"
            onPress={confirmSignOut}
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.logoutButtonPressed,
            ]}>
            <Text style={styles.logoutText}>Keluar</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <LoadingState message="Memuat event yang ditugaskan..." />
        ) : isError ? (
          <ErrorState
            message={getErrorMessage(error, 'Event belum bisa dimuat.')}
            onAction={() => void refetch()}
          />
        ) : !events || events.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Belum ada event aktif</Text>
            <Text style={styles.emptyText}>
              Event yang ditugaskan dan masih aktif akan muncul di sini.
              Hubungi Event Organizer jika event Anda belum ditugaskan.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {events.map((event) => (
              <GateEventCard key={event.id} event={event} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  topRowText: {
    flex: 1,
    gap: spacing.xs,
  },
  greeting: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fontSize.xxl,
    fontWeight: '700',
  },
  logoutButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  logoutButtonPressed: {
    backgroundColor: colors.brandLight,
  },
  logoutText: {
    color: colors.brandNavy,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  list: {
    gap: spacing.md,
  },
  eventCard: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  eventHeader: {
    gap: spacing.xs,
  },
  eventStatus: {
    color: colors.brandDeep,
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
  eventTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.xl,
    fontWeight: '700',
    lineHeight: 26,
  },
  eventMeta: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statItem: {
    flex: 1,
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.brandLight,
  },
  statValue: {
    color: colors.brandNavy,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  statsNote: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  scanButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.brandNavy,
  },
  scanButtonPressed: {
    backgroundColor: colors.brandNavyHover,
  },
  scanButtonText: {
    color: colors.surface,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  emptyCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.sm,
    lineHeight: 19,
  },
});
