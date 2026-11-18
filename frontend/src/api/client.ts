import axios from 'axios'

const configuredUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const apiBaseUrl = configuredUrl.replace(/\/+$/, '').endsWith('/api/v1')
  ? configuredUrl.replace(/\/+$/, '')
  : `${configuredUrl.replace(/\/+$/, '')}/api/v1`

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  headers: { Accept: 'application/json' },
})

export type ApiResponse<T> = {
  success: true
  data: T
  message: string
}

export type ApiErrorResponse = {
  success: false
  error?: {
    message?: string
  }
}

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.error?.message || 'Tidak dapat terhubung ke server.'
  }
  return 'Terjadi kesalahan. Silakan coba lagi.'
}
