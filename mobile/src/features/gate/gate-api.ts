import { apiClient, type ApiResponse } from '@/lib/api';

import type {
  GateEvent,
  GateStats,
  ScanManualPayload,
  ScanResult,
  ScanTicketPayload,
} from './gate-types';

export const fetchGateEvents = async () => {
  const response =
    await apiClient.get<ApiResponse<GateEvent[]>>('/gate/events');
  return response.data.data;
};

export const fetchGateStats = async (eventId: string) => {
  const response = await apiClient.get<ApiResponse<GateStats>>(
    `/gate/events/${eventId}/stats`,
  );
  return response.data.data;
};

export const scanQrTicket = async (payload: ScanTicketPayload) => {
  const response = await apiClient.post<ApiResponse<ScanResult>>(
    '/gate/scan',
    payload,
  );
  return response.data.data;
};

export const scanManualTicket = async (payload: ScanManualPayload) => {
  const response = await apiClient.post<ApiResponse<ScanResult>>(
    '/gate/scan-manual',
    payload,
  );
  return response.data.data;
};
