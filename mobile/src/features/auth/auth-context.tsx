import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { getErrorMessage, isNetworkError, setUnauthorizedHandler } from '@/lib/api';
import {
  clearSessionTokens,
  loadSessionTokens,
  saveSessionTokens,
} from '@/lib/session';

import { fetchMe, loginRequest, logoutRequest } from './auth-api';
import type { AuthUser } from './auth-types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export type SignInResult =
  | { ok: true }
  | { ok: false; message: string };

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  permissions: string[];
  isGateOfficer: boolean;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const hasGateAccess = (user: AuthUser | null, permissions: string[]) =>
  user?.role === 'GATE_OFFICER' && permissions.includes('ticket.scan');

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.clear();
      setUser(null);
      setPermissions([]);
      setStatus('unauthenticated');
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      const tokens = await loadSessionTokens();
      if (!tokens) {
        if (active) {
          setStatus('unauthenticated');
        }
        return;
      }
      try {
        const profile = await fetchMe();
        if (!active) {
          return;
        }
        if (!hasGateAccess(profile.user, profile.permissions)) {
          await clearSessionTokens();
          queryClient.clear();
          setUser(null);
          setPermissions([]);
          setStatus('unauthenticated');
          return;
        }
        setUser(profile.user);
        setPermissions(profile.permissions);
        setStatus('authenticated');
      } catch {
        if (!active) {
          return;
        }
        await clearSessionTokens();
        queryClient.clear();
        setUser(null);
        setPermissions([]);
        setStatus('unauthenticated');
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, [queryClient]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      try {
        const session = await loginRequest(email.trim(), password);
        if (!hasGateAccess(session.user, session.permissions)) {
          try {
            await logoutRequest(session.refreshToken);
          } catch {
            // Sesi akun non-Gate Officer tidak perlu dipertahankan.
          }
          return {
            ok: false,
            message: 'Akun ini tidak memiliki akses Gate Officer.',
          };
        }
        await saveSessionTokens({
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
        });
        queryClient.clear();
        setUser(session.user);
        setPermissions(session.permissions);
        setStatus('authenticated');
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          message: isNetworkError(error)
            ? 'Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.'
            : getErrorMessage(error, 'Login gagal. Periksa email dan password.'),
        };
      }
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    const tokens = await loadSessionTokens();
    if (tokens?.refreshToken) {
      try {
        await logoutRequest(tokens.refreshToken);
      } catch {
        // Logout lokal tetap dilanjutkan meski server tidak dapat dihubungi.
      }
    }
    await clearSessionTokens();
    queryClient.clear();
    setUser(null);
    setPermissions([]);
    setStatus('unauthenticated');
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      permissions,
      isGateOfficer: hasGateAccess(user, permissions),
      signIn,
      signOut,
    }),
    [status, user, permissions, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider');
  }
  return context;
}
