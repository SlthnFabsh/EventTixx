import { apiClient, type ApiResponse } from '../../api/client'

export const getData = async <T,>(path: string): Promise<T> => {
  const response = await apiClient.get<ApiResponse<T>>(path)
  return response.data.data
}

export const postData = async <T,>(path: string, body?: unknown): Promise<T> => {
  const response = await apiClient.post<ApiResponse<T>>(path, body)
  return response.data.data
}

export const patchData = async <T,>(path: string, body: unknown): Promise<T> => {
  const response = await apiClient.patch<ApiResponse<T>>(path, body)
  return response.data.data
}

export const deleteData = async (path: string): Promise<void> => {
  await apiClient.delete(path)
}

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

export const formatDateOnly = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value))

export const formatBps = (bps: number) =>
  `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(bps / 100)}%`

export const maskAccountNumber = (accountNumber: string) => {
  if (accountNumber.length <= 4) return accountNumber
  return `••••${accountNumber.slice(-4)}`
}

export const statusLabel = (status: string) => {
  const labels: Record<string, string> = {
    PENDING: 'Menunggu',
    VERIFIED: 'Terverifikasi',
    SUSPENDED: 'Ditangguhkan',
    REJECTED: 'Ditolak',
    REQUESTED: 'Diajukan',
    UNDER_REVIEW: 'Ditinjau',
    APPROVED: 'Disetujui',
    PROCESSING: 'Diproses',
    COMPLETED: 'Selesai',
    FAILED: 'Gagal',
    PAID: 'Lunas',
    ACTIVE: 'Aktif',
    DRAFT: 'Draf',
    PENDING_REVIEW: 'Menunggu review',
    PUBLISHED: 'Terbit',
    ONGOING: 'Berlangsung',
    FINISHED: 'Selesai',
    CANCELLED: 'Dibatalkan',
  }
  return labels[status] ?? status
}
