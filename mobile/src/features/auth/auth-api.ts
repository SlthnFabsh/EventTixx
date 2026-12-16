import { apiClient, type ApiResponse } from '@/lib/api';

import type { AuthSessionResponse, MeResponse } from './auth-types';

export const loginRequest = async (email: string, password: string) => {
  const response = await apiClient.post<ApiResponse<AuthSessionResponse>>(
    '/auth/login',
    { email, password },
  );
  return response.data.data;
};

export const fetchMe = async () => {
  const response = await apiClient.get<ApiResponse<MeResponse>>('/auth/me');
  return response.data.data;
};

export const logoutRequest = async (refreshToken: string) => {
  await apiClient.post('/auth/logout', { refreshToken });
};
