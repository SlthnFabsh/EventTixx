import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchGateEvents,
  fetchGateStats,
  scanManualTicket,
  scanQrTicket,
} from './gate-api';
import type { ScanManualPayload, ScanTicketPayload } from './gate-types';

export const gateKeys = {
  events: ['gate', 'events'] as const,
  stats: (eventId: string) => ['gate', 'stats', eventId] as const,
};

export const useGateEvents = () =>
  useQuery({
    queryKey: gateKeys.events,
    queryFn: fetchGateEvents,
  });

export const useGateStats = (eventId: string | null) =>
  useQuery({
    queryKey: gateKeys.stats(eventId ?? ''),
    queryFn: () => fetchGateStats(eventId as string),
    enabled: Boolean(eventId),
  });

export const useScanQr = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ScanTicketPayload) => scanQrTicket(payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: gateKeys.stats(variables.eventId),
      });
    },
  });
};

export const useScanManual = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ScanManualPayload) => scanManualTicket(payload),
    onSuccess: (_result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: gateKeys.stats(variables.eventId),
      });
    },
  });
};
