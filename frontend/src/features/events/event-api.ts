import { apiClient, type ApiResponse } from '../../api/client'

export type TicketCategory = {
  id: string
  name: string
  description: string | null
  price: number
  maxPerOrder: number
  saleStartAt: string | null
  saleEndAt: string | null
  available: number
  saleState: 'UPCOMING' | 'ON_SALE' | 'SOLD_OUT' | 'CLOSED'
}

export type PublicEvent = {
  id: string
  title: string
  slug: string
  description: string | null
  posterUrl: string | null
  venueName: string
  venueAddress: string | null
  city: string
  startAt: string
  endAt: string | null
  status?: string
  categories?: TicketCategory[]
}

export type EventListResponse = {
  items: PublicEvent[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

export const getEvents = async (params: {
  q?: string
  city?: string
  page?: number
  pageSize?: number
} = {}): Promise<EventListResponse> => {
  const response = await apiClient.get<ApiResponse<EventListResponse>>('/events', {
    params,
  })
  return response.data.data
}

export const getEvent = async (slug: string): Promise<PublicEvent> => {
  const response = await apiClient.get<ApiResponse<PublicEvent>>(
    `/events/${encodeURIComponent(slug)}`,
  )
  return response.data.data
}
