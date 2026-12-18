import { useQueryClient } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorState, LoadingState } from '@/components/screen-state';
import { colors, radius } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useGateEvents, useGateStats } from '@/features/gate/gate-hooks';
import type { GateEvent, GateStats } from '@/features/gate/gate-types';
import { getErrorMessage, isNetworkError } from '@/lib/api';
import { formatDateRange } from '@/lib/format';

const PERFORATION_DASHES = Array.from({ length: 14 }, (_, index) => index);

function usePressFeedback() {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return {
    hovered,
    focused,
    pressProps: {
      onHoverIn: () => setHovered(true),
      onHoverOut: () => setHovered(false),
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
    },
  };
}

function getProgressNote(stats: GateStats) {
  if (stats.totalTickets === 0) {
    return 'Belum ada tiket untuk event ini.';
  }
  if (stats.remaining === 0) {
    return 'Semua tiket sudah check-in.';
  }
  return `${stats.remaining} tiket belum check-in.`;
}

function RefreshButton({
  isRefetching,
  onPress,
}: {
  isRefetching: boolean;
  onPress: () => void;
}) {
  const refreshFx = usePressFeedback();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        isRefetching ? 'Sedang memuat ulang daftar event' : 'Muat ulang daftar event'
      }
      accessibilityState={{ disabled: isRefetching, busy: isRefetching }}
      disabled={isRefetching}
      onPress={onPress}
      {...refreshFx.pressProps}
      style={({ pressed }) => [
        styles.refreshButton,
        refreshFx.hovered && !isRefetching && styles.refreshButtonHovered,
        pressed && !isRefetching && styles.refreshButtonPressed,
        refreshFx.focused && styles.refreshButtonFocused,
        isRefetching && styles.refreshButtonBusy,
      ]}>
      {isRefetching ? (
        <ActivityIndicator size="small" color={colors.brandDeep} />
      ) : null}
      <Text style={styles.refreshText}>
        {isRefetching ? 'Memuat...' : 'Muat ulang'}
      </Text>
    </Pressable>
  );
}

function GateEventCard({ event }: { event: GateEvent }) {
  const router = useRouter();
  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    isFetching: isStatsFetching,
    refetch: refetchStats,
  } = useGateStats(event.id);
  const scanFx = usePressFeedback();
  const retryFx = usePressFeedback();
  const isOngoing = event.status === 'ONGOING';
  const statusLabel = isOngoing ? 'Sedang berlangsung' : 'Aktif';
  const statusColor = isOngoing ? colors.success : colors.brandDeep;

  return (
    <View style={styles.ticket}>
      <View style={styles.ticketTop}>
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>

        <Text style={styles.eventTitle}>{event.title}</Text>

        <View style={styles.metaList}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Lokasi</Text>
            <Text style={styles.metaValue}>{event.venueName}</Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Waktu</Text>
            <Text style={styles.metaValue}>
              {formatDateRange(event.startAt, event.endAt)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.perforation}>
        <View style={[styles.notch, styles.notchLeft]} />
        <View style={styles.dashRow}>
          {PERFORATION_DASHES.map((dash) => (
            <View key={dash} style={styles.dash} />
          ))}
        </View>
        <View style={[styles.notch, styles.notchRight]} />
      </View>

      <View style={styles.ticketBottom}>
        <View style={styles.statsBlock}>
          {isStatsLoading ? (
            <View
              style={styles.statsLoading}
              accessibilityRole="progressbar"
              accessibilityLabel="Memuat statistik event">
              <ActivityIndicator size="small" color={colors.brandDeep} />
              <Text style={styles.statsMessage}>Memuat statistik event...</Text>
            </View>
          ) : !stats || isStatsError ? (
            isStatsFetching ? (
              <View
                style={styles.statsLoading}
                accessibilityRole="progressbar"
                accessibilityLabel="Memuat ulang statistik event">
                <ActivityIndicator size="small" color={colors.brandDeep} />
                <Text style={styles.statsMessage}>Memuat ulang statistik...</Text>
              </View>
            ) : (
              <View style={styles.statsError}>
                <Text style={styles.statsMessage}>Statistik belum bisa dimuat.</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Coba lagi memuat statistik event"
                  onPress={() => void refetchStats()}
                  {...retryFx.pressProps}
                  style={({ pressed }) => [
                    styles.retryButton,
                    retryFx.hovered && styles.retryButtonHovered,
                    pressed && styles.retryButtonPressed,
                    retryFx.focused && styles.retryButtonFocused,
                  ]}>
                  <Text style={styles.retryText}>Coba lagi</Text>
                </Pressable>
              </View>
            )
          ) : (
            <View
              style={styles.progressBlock}
              accessibilityRole="progressbar"
              accessibilityLabel="Progres check-in"
              accessibilityValue={{
                min: 0,
                max: Math.max(stats.totalTickets, 1),
                now: Math.min(stats.checkedIn, stats.totalTickets),
                text: `${stats.checkedIn} dari ${stats.totalTickets} tiket sudah check-in. ${getProgressNote(stats)}`,
              }}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressTitle}>Progres check-in</Text>
                <Text style={styles.progressCount}>
                  <Text style={styles.progressCountStrong}>{stats.checkedIn}</Text>
                  {` / ${stats.totalTickets} tiket`}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                {stats.checkedIn > 0 ? (
                  <View style={[styles.progressFill, { flex: stats.checkedIn }]} />
                ) : null}
                {stats.remaining > 0 ? <View style={{ flex: stats.remaining }} /> : null}
              </View>
              <Text style={styles.progressNote}>{getProgressNote(stats)}</Text>
            </View>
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
          {...scanFx.pressProps}
          style={({ pressed }) => [
            styles.scanButton,
            scanFx.hovered && styles.scanButtonStrong,
            pressed && styles.scanButtonStrong,
            scanFx.focused && styles.scanButtonFocused,
          ]}>
          <Text style={styles.scanButtonText}>Scan Tiket</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function GateEventsScreen() {
  const { user, signOut } = useAuth();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const logoutFx = usePressFeedback();
  const {
    data: events,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useGateEvents();

  const isWide = width >= 480;
  const eventErrorMessage = isNetworkError(error)
    ? 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.'
    : getErrorMessage(error, 'Event belum bisa dimuat.');

  const refreshEvents = async () => {
    await Promise.all([
      refetch(),
      queryClient.invalidateQueries({ queryKey: ['gate', 'stats'] }),
    ]);
  };

  const confirmSignOut = () => {
    const message = 'Anda perlu masuk lagi untuk memindai tiket.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Keluar dari akun? ${message}`)) {
        void signOut();
      }
      return;
    }
    Alert.alert('Keluar dari akun?', message, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refreshEvents()}
            tintColor={colors.brand}
            colors={[colors.brand]}
            progressBackgroundColor={colors.brandNavyHover}
          />
        }>
        <View
          style={[
            styles.frame,
            {
              paddingTop: insets.top + (isWide ? 24 : 0),
              paddingBottom: isWide ? Math.max(insets.bottom, 24) : 0,
            },
          ]}>
          <View style={styles.hero}>
            <View style={styles.brandRow}>
              <View style={styles.brandLeft}>
                <Image
                  source={require('../../../assets/images/icon.png')}
                  style={styles.brandIcon}
                  accessible={false}
                  accessibilityIgnoresInvertColors
                />
                <Text style={styles.brandName}>EventTixx Gate</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Keluar dari akun"
                onPress={confirmSignOut}
                {...logoutFx.pressProps}
                style={({ pressed }) => [
                  styles.logoutButton,
                  logoutFx.hovered && styles.logoutButtonHovered,
                  pressed && styles.logoutButtonPressed,
                  logoutFx.focused && styles.logoutButtonFocused,
                ]}>
                <Text style={styles.logoutText}>Keluar</Text>
              </Pressable>
            </View>

            <View style={styles.heroCopy}>
              <Text style={styles.greeting}>Halo, {user?.name ?? 'Gate Officer'}</Text>
              <Text style={styles.title} accessibilityRole="header">
                Pilih Event
              </Text>
              <Text style={styles.subtitle}>
                Pilih event yang akan dijaga, lalu mulai scan tiket di pintu masuk.
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.sheet,
              isWide && styles.sheetWide,
              { paddingBottom: isWide ? 28 : Math.max(insets.bottom, 28) },
            ]}>
            {isLoading ? (
              <LoadingState message="Memuat event yang ditugaskan..." />
            ) : isError ? (
              <ErrorState message={eventErrorMessage} onAction={() => void refreshEvents()} />
            ) : !events || events.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Belum ada event aktif</Text>
                <Text style={styles.emptyText}>
                  Event yang ditugaskan dan masih aktif akan muncul di sini. Hubungi
                  Event Organizer jika event Anda belum ditugaskan.
                </Text>
                <View style={styles.emptyAction}>
                  <RefreshButton isRefetching={isRefetching} onPress={() => void refreshEvents()} />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.listHeader}>
                  <Text style={styles.listHeaderText}>
                    {events.length} event ditugaskan
                  </Text>
                  <RefreshButton isRefetching={isRefetching} onPress={() => void refreshEvents()} />
                </View>

                <View style={styles.list}>
                  {events.map((event) => (
                    <GateEventCard key={event.id} event={event} />
                  ))}
                </View>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brandNavy,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.brandNavy,
  },
  frame: {
    width: '100%',
    maxWidth: 468,
    flexGrow: 1,
    alignSelf: 'center',
  },
  hero: {
    gap: 24,
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 28,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
    gap: 12,
  },
  brandIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  brandName: {
    color: colors.surface,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  logoutButton: {
    minHeight: 44,
    minWidth: 76,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    outlineStyle: 'solid',
    outlineWidth: 0,
    cursor: 'pointer',
  },
  logoutButtonHovered: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  logoutButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  logoutButtonFocused: {
    borderColor: colors.brand,
  },
  logoutText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  heroCopy: {
    gap: 8,
  },
  greeting: {
    color: '#cbdaf0',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  title: {
    color: colors.surface,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 36,
  },
  subtitle: {
    maxWidth: 330,
    color: '#cbdaf0',
    fontSize: 14,
    lineHeight: 21,
  },
  sheet: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 22,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.background,
  },
  sheetWide: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  listHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  listHeaderText: {
    flexShrink: 1,
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  refreshButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.sm,
    outlineStyle: 'solid',
    outlineWidth: 0,
    cursor: 'pointer',
  },
  refreshButtonHovered: {
    backgroundColor: colors.brandLight,
  },
  refreshButtonPressed: {
    backgroundColor: colors.brandBorder,
  },
  refreshButtonFocused: {
    borderColor: colors.brandDeep,
  },
  refreshButtonBusy: {
    backgroundColor: colors.brandLight,
    cursor: 'not-allowed',
  },
  refreshText: {
    color: colors.brandDeep,
    fontSize: 13,
    fontWeight: '700',
  },
  list: {
    gap: 18,
  },
  ticket: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  ticketTop: {
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
  },
  eventTitle: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
    lineHeight: 28,
  },
  metaList: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  metaLabel: {
    width: 46,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 20,
  },
  metaValue: {
    flex: 1,
    minWidth: 0,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  perforation: {
    height: 26,
    justifyContent: 'center',
  },
  notch: {
    position: 'absolute',
    top: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.background,
  },
  notchLeft: {
    left: -13,
  },
  notchRight: {
    right: -13,
  },
  dashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginHorizontal: 22,
    height: 2,
  },
  dash: {
    flex: 1,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: '#cbd8e7',
  },
  ticketBottom: {
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 18,
  },
  statsBlock: {
    minHeight: 70,
    justifyContent: 'center',
  },
  statsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  statsMessage: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  statsError: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  retryButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.sm,
    outlineStyle: 'solid',
    outlineWidth: 0,
    cursor: 'pointer',
  },
  retryButtonHovered: {
    backgroundColor: colors.brandLight,
  },
  retryButtonPressed: {
    backgroundColor: colors.brandBorder,
  },
  retryButtonFocused: {
    borderColor: colors.brandDeep,
  },
  retryText: {
    color: colors.brandDeep,
    fontSize: 13,
    fontWeight: '700',
  },
  progressBlock: {
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  progressTitle: {
    color: colors.brandNavy,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  progressCount: {
    marginLeft: 'auto',
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 22,
  },
  progressCountStrong: {
    color: colors.brandNavy,
    fontSize: 17,
    fontWeight: '800',
  },
  progressTrack: {
    height: 8,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: '#e4edf7',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.brandDeep,
  },
  progressNote: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
  },
  scanButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: radius.md,
    backgroundColor: colors.brandNavy,
    outlineStyle: 'solid',
    outlineWidth: 0,
    cursor: 'pointer',
  },
  scanButtonStrong: {
    backgroundColor: colors.brandNavyHover,
  },
  scanButtonFocused: {
    borderColor: colors.brand,
  },
  scanButtonText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
  },
  emptyCard: {
    gap: 8,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  emptyAction: {
    alignSelf: 'flex-start',
    marginLeft: -10,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
});
