import { apiClient, type ApiResponse } from '../../../api/client'

export type PageResult<T> = {
  items: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
}

export type EventStaff = {
  userId: string
  user: { id: string; name: string; email: string; status: string }
}

export type ManagedEvent = {
  id: string
  title: string
  slug: string
  city: string
  venueName: string
  venueAddress: string | null
  description: string | null
  posterUrl: string | null
  startAt: string
  endAt: string | null
  status: string
  gateAccountCount: number
  reviewNote: string | null
  createdAt?: string
  staff: EventStaff[]
  _count?: { categories: number; vouchers: number }
  activation?: { paidAmount: number } | null
}

export type GateOfficer = {
  id: string
  name: string
  email: string
}

export type ManagedCategory = {
  id: string
  name: string
  price: number
  quota: number
  sold: number
  reserved: number
  isActive: boolean
  maxPerOrder: number
  saleStartAt: string | null
  saleEndAt: string | null
}

export type ManagedVoucher = {
  id: string
  code: string
  discountType: 'PERCENT' | 'FIXED'
  discountValue: number
  maxDiscount: number | null
  minPurchase: number
  quota: number | null
  used: number
  isActive: boolean
  eventId: string | null
  startAt: string
  endAt: string
}

export const MAX_POSTER_BYTES = 2 * 1024 * 1024
export const POSTER_ACCEPT = 'image/jpeg,image/png,image/webp'

export const validatePosterFile = (file: File) => {
  if (!POSTER_ACCEPT.split(',').includes(file.type)) {
    return 'Poster harus berupa gambar JPG, PNG, atau WebP.'
  }
  if (file.size > MAX_POSTER_BYTES) {
    return 'Ukuran poster maksimal 2 MB.'
  }
  return ''
}

export const uploadPoster = async (file: File) => {
  const formData = new FormData()
  formData.append('poster', file)
  const response = await apiClient.post<ApiResponse<{ url: string }>>('/manage/events/poster', formData)
  return response.data.data.url
}

export const toDateTimeLocal = (value: string) => {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export const canEditEvent = (status: string) =>
  ['DRAFT', 'REJECTED', 'PUBLISHED', 'ONGOING', 'FINISHED'].includes(status)

export const canEditEventSchedule = (status: string) =>
  ['DRAFT', 'REJECTED'].includes(status)

export const canEditEventCategories = (status: string) =>
  ['DRAFT', 'REJECTED'].includes(status)
