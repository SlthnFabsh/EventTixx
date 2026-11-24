import { apiClient, type ApiResponse } from '../../api/client'

export type TicketHistoryStatus = 'ACTIVE' | 'USED' | 'EXPIRED' | 'CANCELLED'

export type TicketHistoryItem = {
  id: string
  ticketCode: string
  status: TicketHistoryStatus
  qrToken: string | null
  holderName: string | null
  usedAt: string | null
  createdAt: string
  category: string
  event: {
    title: string
    posterUrl: string | null
    venueName: string
    city: string
    startAt: string
  }
  order: {
    orderCode: string
    createdAt: string
  }
}

export const getMyTickets = async (): Promise<TicketHistoryItem[]> => {
  const response = await apiClient.get<ApiResponse<TicketHistoryItem[]>>('/tickets/mine')
  return response.data.data
}
