import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fontSize, radius, spacing } from '@/constants/theme';
import type { ScanOutcome } from '@/features/gate/scan-result';
import { scanPresentations } from '@/features/gate/scan-result';
import { formatDateTime } from '@/lib/format';

export function ScanOutcomeOverlay({
  outcome,
  onClose,
}: {
  outcome: ScanOutcome;
  onClose: () => void;
}) {
  if (outcome.kind === 'error') {
    return (
      <View
        style={[styles.root, { backgroundColor: colors.danger }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        accessibilityViewIsModal>
        <SafeAreaView style={styles.safeArea}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>Scan Tidak Berhasil</Text>
            <Text style={styles.description}>{outcome.message}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup pesan kesalahan"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}>
              <Text style={styles.closeButtonText}>Tutup</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </View>
    );
  }

  const { data } = outcome;
  const presentation = scanPresentations[data.result];
  const backgroundColor =
    presentation.tone === 'success'
      ? colors.success
      : presentation.tone === 'warning'
        ? colors.warning
        : colors.danger;

  const details: { label: string; value: string }[] = [];
  if (data.ticketCode) {
    details.push({ label: 'Kode tiket', value: data.ticketCode });
  }
  if (data.categoryName) {
    details.push({ label: 'Kategori', value: data.categoryName });
  }
  if (data.holderName) {
    details.push({ label: 'Nama pemegang tiket', value: data.holderName });
  }
  if (data.usedAt) {
    details.push({ label: 'Waktu scan', value: formatDateTime(data.usedAt) });
  }
  if (data.previousOfficer) {
    details.push({ label: 'Petugas sebelumnya', value: data.previousOfficer });
  }

  return (
    <View
      style={[styles.root, { backgroundColor }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      accessibilityViewIsModal>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>{presentation.title}</Text>
          <Text style={styles.description}>{presentation.description}</Text>

          {details.length > 0 && (
            <View style={styles.detailCard}>
              {details.map((item) => (
                <View key={item.label} style={styles.detailRow}>
                  <Text style={styles.detailLabel}>{item.label}</Text>
                  <Text style={styles.detailValue}>{item.value}</Text>
                </View>
              ))}
            </View>
          )}

          <Text style={styles.footer}>Kembali ke scanner...</Text>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
  },
  title: {
    color: colors.surface,
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 36,
  },
  description: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: fontSize.lg,
    lineHeight: 24,
  },
  detailCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: fontSize.xs,
  },
  detailValue: {
    color: colors.surface,
    fontSize: fontSize.lg,
    fontWeight: '700',
    lineHeight: 22,
  },
  footer: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: fontSize.sm,
    textAlign: 'center',
  },
  closeButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  closeButtonPressed: {
    backgroundColor: colors.brandLight,
  },
  closeButtonText: {
    color: colors.danger,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
});
