import axios from 'axios'
import { refreshSession } from '../features/auth/auth-api'
import {
  clearAuthSession,
  getStoredAccessToken,
  persistAuthSession,
} from '../features/auth/auth-session'

const configuredUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000'
const apiBaseUrl = configuredUrl.replace(/\/+$/, '').endsWith('/api/v1')
  ? configuredUrl.replace(/\/+$/, '')
  : `${configuredUrl.replace(/\/+$/, '')}/api/v1`

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

const backendOrigin = apiBaseUrl.replace(/\/api\/v1$/, '')

export const resolveAssetUrl = (value: string | null | undefined): string | null => {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  return `${backendOrigin}${value.startsWith('/') ? value : `/${value}`}`
}

apiClient.interceptors.request.use((config) => {
  const accessToken = getStoredAccessToken()
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

let refreshRequest: Promise<string> | null = null

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || !error.config || error.response?.status !== 401) {
      return Promise.reject(error)
    }

    const request = error.config
    const requestUrl = request.url ?? ''
    const isAuthRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/refresh')
    const hasRetried = request.headers.get('X-Auth-Retry') === '1'
    if (isAuthRequest || hasRetried || !getStoredAccessToken()) {
      return Promise.reject(error)
    }

    try {
      if (!refreshRequest) {
        refreshRequest = refreshSession()
          .then((session) => {
            persistAuthSession(session)
            return session.accessToken
          })
          .catch((refreshError: unknown) => {
            clearAuthSession()
            throw refreshError
          })
          .finally(() => {
            refreshRequest = null
          })
      }

      const accessToken = await refreshRequest
      request.headers.set('Authorization', `Bearer ${accessToken}`)
      request.headers.set('X-Auth-Retry', '1')
      return apiClient(request)
    } catch {
      return Promise.reject(error)
    }
  },
)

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
