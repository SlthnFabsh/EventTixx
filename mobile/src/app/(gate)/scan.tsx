import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as Device from 'expo-device';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorState, LoadingState } from '@/components/screen-state';
import { colors, fontSize, radius, spacing } from '@/constants/theme';
import { useGateEvents, useGateStats, useScanManual, useScanQr } from '@/features/gate/gate-hooks';
import { ScanOutcomeOverlay } from '@/features/gate/scan-outcome-overlay';
import { scanPresentations, type ScanOutcome } from '@/features/gate/scan-result';
import { getErrorMessage } from '@/lib/api';

const MANUAL_CODE_PATTERN = /^ETX-[A-Z0-9]{8}$/;

export default function GateScanScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const frameSize = Math.min(240, width - 96);
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();
  const {
    data: events,
    isLoading: eventsLoading,
    isError: eventsError,
    error: eventsErrorObject,
    refetch: refetchEvents,
  } = useGateEvents();
  const event = events?.find((item) => item.id === eventId);
  const { data: stats } = useGateStats(event?.id ?? null);
  const [permission, requestPermission] = useCameraPermissions();
  const scanQr = useScanQr();
  const scanManual = useScanManual();

  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');
  const scanningRef = useRef(false);
  const lastPayloadRef = useRef<{ value: string; at: number } | null>(null);

  const deviceInfo = `${Device.osName ?? Platform.OS} ${Device.modelName ?? ''}`
    .trim()
    .slice(0, 200);

  useEffect(() => {
    if (!outcome) {
      return;
    }
    const tone =
      outcome.kind === 'error'
        ? 'danger'
        : scanPresentations[outcome.data.result].tone;
    const feedback =
      tone === 'success'
        ? Haptics.NotificationFeedbackType.Success
        : tone === 'warning'
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Error;
    void Haptics.notificationAsync(feedback).catch(() => {});

    if (outcome.kind === 'error') {
      return;
    }
    const timer = setTimeout(() => setOutcome(null), 2200);
    return () => clearTimeout(timer);
  }, [outcome]);

  const handleBarcodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      const value = data.trim();
      if (!value || !event || scanningRef.current) {
        return;
      }
      const now = Date.now();
      if (
        lastPayloadRef.current &&
        lastPayloadRef.current.value === value &&
        now - lastPayloadRef.current.at < 4000
      ) {
        return;
      }
      scanningRef.current = true;
      lastPayloadRef.current = { value, at: now };
      setScanning(true);
      try {
        const result = await scanQr.mutateAsync({
          eventId: event.id,
          qrToken: value,
          ...(deviceInfo ? { deviceInfo } : {}),
        });
        setOutcome({ kind: 'result', data: result });
      } catch (error) {
        setOutcome({
          kind: 'error',
          message: getErrorMessage(
            error,
            'Scan gagal. Periksa koneksi lalu coba lagi.',
          ),
        });
      } finally {
        setScanning(false);
        scanningRef.current = false;
      }
    },
    [deviceInfo, event, scanQr],
  );

  const handleManualSubmit = async () => {
    const code = manualCode.trim().toUpperCase();
    if (!MANUAL_CODE_PATTERN.test(code)) {
      setManualError('Format kode harus ETX- diikuti 8 huruf atau angka.');
      return;
    }
    if (!event || scanningRef.current) {
      return;
    }
    scanningRef.current = true;
    setScanning(true);
    setManualError('');
    try {
      const result = await scanManual.mutateAsync({
        eventId: event.id,
        ticketCode: code,
        ...(deviceInfo ? { deviceInfo } : {}),
      });
      setManualOpen(false);
      setManualCode('');
      setOutcome({ kind: 'result', data: result });
    } catch (error) {
      setOutcome({
        kind: 'error',
        message: getErrorMessage(
          error,
          'Validasi kode gagal. Periksa koneksi lalu coba lagi.',
        ),
      });
    } finally {
      setScanning(false);
      scanningRef.current = false;
    }
  };

  if (eventsLoading) {
    return (
      <SafeAreaView style={styles.statusScreen}>
        <LoadingState message="Memuat data event..." />
      </SafeAreaView>
    );
  }

  if (eventsError) {
    return (
      <SafeAreaView style={styles.statusScreen}>
        <ErrorState
          message={getErrorMessage(eventsErrorObject, 'Event belum bisa dimuat.')}
          onAction={() => void refetchEvents()}
        />
      </SafeAreaView>
    );
  }

  if (!event) {
    return (
      <SafeAreaView style={styles.statusScreen}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Event tidak ditemukan</Text>
          <Text style={styles.statusText}>
            Event yang dipilih sudah tidak aktif atau tidak ditugaskan ke akun
            ini.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/events')}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.primaryButtonPressed,
            ]}>
            <Text style={styles.primaryButtonText}>Kembali ke daftar event</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!permission) {
    return (
      <SafeAreaView style={styles.statusScreen}>
        <LoadingState message="Memeriksa izin kamera..." />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.statusScreen}>
        <View style={styles.statusCard}>
          <Text style={styles.statusTitle}>Izin kamera diperlukan</Text>
          <Text style={styles.statusText}>
            Kamera dipakai untuk memindai QR tiket pada event {event.title}.
            Berikan izin kamera agar scanner dapat digunakan.
          </Text>
          {permission.canAskAgain ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void requestPermission()}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              <Text style={styles.primaryButtonText}>Izinkan Kamera</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => void Linking.openSettings()}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.primaryButtonPressed,
              ]}>
              <Text style={styles.primaryButtonText}>Buka Pengaturan</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.secondaryButtonPressed,
            ]}>
            <Text style={styles.secondaryButtonText}>Kembali</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const statsText = stats
    ? `Check-in ${stats.checkedIn} dari ${stats.totalTickets} tiket`
    : 'Memuat statistik...';

  return (
    <View style={styles.scannerRoot}>
      <StatusBar style="light" />

      {!outcome && !manualOpen && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            scanning ? undefined : (result) => void handleBarcodeScanned(result)
          }
        />
      )}

      {!outcome && !manualOpen && (
        <View style={styles.scannerOverlay} pointerEvents="box-none">
          <SafeAreaView edges={['top']} style={styles.scannerTop}>
            <View style={styles.scannerTopRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kembali ke daftar event"
                onPress={() => router.back()}
                style={({ pressed }) => [
                  styles.darkBackButton,
                  pressed && styles.darkButtonPressed,
                ]}>
                <Text style={styles.darkBackText}>Kembali</Text>
              </Pressable>
              <View style={styles.scannerEventInfo}>
                <Text style={styles.scannerEventTitle} numberOfLines={1}>
                  {event.title}
                </Text>
                <Text style={styles.scannerEventMeta} numberOfLines={1}>
                  {statsText}
                </Text>
              </View>
            </View>
          </SafeAreaView>

          <View style={styles.scanFrameArea} pointerEvents="none">
            <View style={[styles.scanFrame, { width: frameSize, height: frameSize }]} />
            <Text style={styles.scanHint}>
              Arahkan QR tiket ke dalam kotak
            </Text>
          </View>

          {scanning && (
            <View
              style={styles.validatingOverlay}
              accessibilityRole="progressbar"
              accessibilityLiveRegion="polite"
              accessibilityLabel="Memvalidasi tiket">
              <ActivityIndicator color={colors.surface} size="large" />
              <Text style={styles.validatingText}>Memvalidasi tiket...</Text>
            </View>
          )}

          <SafeAreaView edges={['bottom']} style={styles.scannerBottom}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Input kode tiket manual"
              onPress={() => {
                setManualOpen(true);
                setManualError('');
              }}
              style={({ pressed }) => [
                styles.manualButton,
                pressed && styles.darkButtonPressed,
              ]}>
              <Text style={styles.manualButtonText}>Input Kode Manual</Text>
            </Pressable>
          </SafeAreaView>
        </View>
      )}

      {manualOpen && !outcome && (
        <SafeAreaView edges={['top', 'bottom']} style={styles.manualScreen}>
          <View style={styles.manualHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup input manual"
              onPress={() => {
                setManualOpen(false);
                setManualError('');
              }}
              style={({ pressed }) => [
                styles.darkBackButton,
                pressed && styles.darkButtonPressed,
              ]}>
              <Text style={styles.darkBackText}>Kembali</Text>
            </Pressable>
            <View style={styles.manualHeaderText}>
              <Text style={styles.manualTitle} accessibilityRole="header">
                Input Kode Manual
              </Text>
              <Text style={styles.manualEvent} numberOfLines={1}>
                {event.title}
              </Text>
            </View>
          </View>

          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView
              contentContainerStyle={styles.manualContent}
              keyboardShouldPersistTaps="handled">
              <View style={styles.manualCard}>
                <Text style={styles.manualLabel}>Kode tiket</Text>
                <TextInput
                  value={manualCode}
                  onChangeText={(text) => {
                    setManualCode(text.toUpperCase());
                    setManualError('');
                  }}
                  accessibilityLabel="Kode tiket"
                  placeholder="ETX-XXXXXXXX"
                  placeholderTextColor="#9fb0c6"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={12}
                  editable={!scanning}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleManualSubmit()}
                  style={styles.manualInput}
                />
                <Text style={styles.manualHint}>
                  Kode tiket terdiri dari ETX- dan 8 huruf atau angka.
                </Text>
                {manualError ? (
                  <Text
                    style={styles.manualError}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive">
                    {manualError}
                  </Text>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Validasi kode tiket"
                  accessibilityState={{ disabled: scanning, busy: scanning }}
                  disabled={scanning}
                  onPress={() => void handleManualSubmit()}
                  style={({ pressed }) => [
                    styles.manualSubmitButton,
                    pressed && styles.manualSubmitPressed,
                    scanning && styles.buttonDisabled,
                  ]}>
                  {scanning ? (
                    <ActivityIndicator color={colors.brandNavy} />
                  ) : (
                    <Text style={styles.manualSubmitText}>Validasi Kode</Text>
                  )}
                </Pressable>
              </View>
              <Text style={styles.manualStats}>{statsText}</Text>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      )}

      {outcome && (
        <ScanOutcomeOverlay
          outcome={outcome}
          onClose={() => setOutcome(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  statusScreen: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  statusCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  statusTitle: {
    color: colors.textPrimary,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: fontSize.md,
    lineHeight: 21,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.brandNavy,
  },
  primaryButtonPressed: {
    backgroundColor: colors.brandNavyHover,
  },
  primaryButtonText: {
    color: colors.surface,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  secondaryButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  secondaryButtonPressed: {
    backgroundColor: colors.brandLight,
  },
  secondaryButtonText: {
    color: colors.brandNavy,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  scannerRoot: {
    flex: 1,
    backgroundColor: '#0a1423',
  },
  scannerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  scannerTop: {
    backgroundColor: 'rgba(10, 20, 35, 0.62)',
  },
  scannerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  darkBackButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(10, 20, 35, 0.45)',
  },
  darkButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  darkBackText: {
    color: colors.surface,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  scannerEventInfo: {
    flex: 1,
    gap: 2,
  },
  scannerEventTitle: {
    color: colors.surface,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  scannerEventMeta: {
    color: '#cfe0f5',
    fontSize: fontSize.xs,
  },
  scanFrameArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  scanFrame: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.brand,
  },
  scanHint: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(10, 20, 35, 0.62)',
    color: colors.surface,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  validatingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(10, 20, 35, 0.65)',
  },
  validatingText: {
    color: colors.surface,
    fontSize: fontSize.md,
    fontWeight: '700',
  },
  scannerBottom: {
    backgroundColor: 'rgba(10, 20, 35, 0.62)',
  },
  manualButton: {
    minHeight: 48,
    margin: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(10, 20, 35, 0.5)',
  },
  manualButtonText: {
    color: colors.surface,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  manualScreen: {
    flex: 1,
    backgroundColor: colors.brandNavy,
  },
  manualHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  manualHeaderText: {
    flex: 1,
    gap: 2,
  },
  manualTitle: {
    color: colors.surface,
    fontSize: fontSize.xl,
    fontWeight: '700',
  },
  manualEvent: {
    color: '#cfe0f5',
    fontSize: fontSize.sm,
  },
  manualContent: {
    flexGrow: 1,
    gap: spacing.lg,
    padding: spacing.lg,
  },
  manualCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  manualLabel: {
    color: colors.surface,
    fontSize: fontSize.sm,
    fontWeight: '700',
  },
  manualInput: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    color: colors.surface,
    fontSize: fontSize.xl,
    fontWeight: '700',
    letterSpacing: 1,
  },
  manualHint: {
    color: '#b9cbe2',
    fontSize: fontSize.sm,
    lineHeight: 18,
  },
  manualError: {
    color: '#ffb4ab',
    fontSize: fontSize.sm,
    fontWeight: '600',
    lineHeight: 18,
  },
  manualSubmitButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.brandLight,
  },
  manualSubmitPressed: {
    backgroundColor: colors.brandBorder,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  manualSubmitText: {
    color: colors.brandNavy,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  manualStats: {
    color: '#b9cbe2',
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
});
