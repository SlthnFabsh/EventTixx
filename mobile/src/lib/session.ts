import * as SecureStore from 'expo-secure-store';

export type SessionTokens = {
  accessToken: string;
  refreshToken: string;
};

const ACCESS_TOKEN_KEY = 'eventtixx.access_token';
const REFRESH_TOKEN_KEY = 'eventtixx.refresh_token';

let cachedTokens: SessionTokens | null = null;
let hydrated = false;

export const getCachedTokens = () => cachedTokens;

export const loadSessionTokens = async (): Promise<SessionTokens | null> => {
  if (hydrated) {
    return cachedTokens;
  }
  hydrated = true;
  try {
    const [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    ]);
    cachedTokens =
      accessToken && refreshToken ? { accessToken, refreshToken } : null;
  } catch {
    cachedTokens = null;
  }
  return cachedTokens;
};

export const saveSessionTokens = async (tokens: SessionTokens) => {
  cachedTokens = tokens;
  hydrated = true;
  await Promise.all([
    SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken),
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken),
  ]);
};

export const clearSessionTokens = async () => {
  cachedTokens = null;
  hydrated = true;
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    ]);
  } catch {
    // Token cache sudah dikosongkan di memori meski penyimpanan gagal dihapus.
  }
};
