import {
  create,
  isAxiosError,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';

import {
  clearSessionTokens,
  getCachedTokens,
  loadSessionTokens,
  saveSessionTokens,
} from '@/lib/session';

const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  message?: string;
};

export type ApiErrorBody = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export const apiClient = create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

const rawClient = create({
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

let unauthorizedHandler: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

const refreshAccessToken = async (): Promise<string | null> => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const tokens = getCachedTokens() ?? (await loadSessionTokens());
      if (!tokens?.refreshToken) {
        return null;
      }
      try {
        const response = await rawClient.post<
          ApiResponse<{ accessToken: string; refreshToken: string }>
        >(
          `${API_URL}/auth/refresh`,
          { refreshToken: tokens.refreshToken },
        );
        const nextTokens = {
          accessToken: response.data.data.accessToken,
          refreshToken: response.data.data.refreshToken,
        };
        await saveSessionTokens(nextTokens);
        return nextTokens.accessToken;
      } catch {
        return null;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

apiClient.interceptors.request.use(async (config) => {
  const tokens = getCachedTokens() ?? (await loadSessionTokens());
  if (tokens?.accessToken) {
    config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetryConfig | undefined;
    const status = error.response?.status;
    const url = original?.url ?? '';
    const skipRefresh =
      url.endsWith('/auth/login') ||
      url.endsWith('/auth/refresh') ||
      url.endsWith('/auth/logout');

    if (status === 401 && original && !original._retry && !skipRefresh) {
      original._retry = true;
      const nextToken = await refreshAccessToken();
      if (nextToken) {
        original.headers.Authorization = `Bearer ${nextToken}`;
        return apiClient(original);
      }
      await clearSessionTokens();
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  },
);

export const getErrorMessage = (
  error: unknown,
  fallback = 'Terjadi kesalahan. Coba lagi.',
) => {
  if (isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.error?.message ?? error.message ?? fallback;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
};

export const isNetworkError = (error: unknown) =>
  isAxiosError(error) && !error.response;
