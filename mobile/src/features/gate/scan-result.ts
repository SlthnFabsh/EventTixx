import type { ScanResult, ScanResultCode } from './gate-types';

export type ScanTone = 'success' | 'warning' | 'danger';

export type ScanPresentation = {
  title: string;
  description: string;
  tone: ScanTone;
};

export type ScanOutcome =
  | { kind: 'result'; data: ScanResult }
  | { kind: 'error'; message: string };

export const scanPresentations: Record<ScanResultCode, ScanPresentation> = {
  VALID: {
    title: 'Tiket Valid',
    description: 'Tiket berhasil divalidasi dan siap digunakan masuk.',
    tone: 'success',
  },
  ALREADY_USED: {
    title: 'Tiket Sudah Dipakai',
    description: 'Tiket ini sudah pernah dipindai sebelumnya.',
    tone: 'warning',
  },
  INVALID: {
    title: 'Tiket Tidak Dikenali',
    description: 'Kode tiket tidak ditemukan di sistem.',
    tone: 'danger',
  },
  WRONG_EVENT: {
    title: 'Tiket Event Lain',
    description: 'Tiket ini bukan untuk event yang sedang dipilih.',
    tone: 'danger',
  },
  CANCELLED: {
    title: 'Tiket Dibatalkan',
    description: 'Tiket ini sudah dibatalkan dan tidak dapat digunakan.',
    tone: 'danger',
  },
};
