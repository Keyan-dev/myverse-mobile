import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import {
  logoutApi,
  refreshAccessToken,
  registerSessionLostHandler,
  requestOtpApi,
  setAccessToken,
  verifyOtpApi,
  verifyTotpApi,
} from './apiClient';
import {
  clearRefreshToken,
  setLastEmail,
  setRefreshToken,
} from './tokenStorage';

export type AuthStatus = 'loading' | 'signed_out' | 'signed_in';

interface AuthContextValue {
  status: AuthStatus;
  ownerEmail: string | null;
  requestOtp: (email: string) => Promise<{ message: string; expiresInSeconds?: number }>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  verifyTotp: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getDeviceLabel(): string {
  if (Platform.OS === 'ios') return 'MyVerse iOS';
  if (Platform.OS === 'android') return 'MyVerse Android';
  return 'MyVerse Web PWA';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);

  useEffect(() => {
    registerSessionLostHandler(() => {
      setStatus('signed_out');
    });

    let active = true;
    (async () => {
      const token = await refreshAccessToken();
      if (!active) return;
      setStatus(token ? 'signed_in' : 'signed_out');
    })();

    return () => {
      active = false;
      registerSessionLostHandler(null);
    };
  }, []);

  const requestOtp = useCallback(async (email: string) => {
    const clean = email.trim().toLowerCase();
    await setLastEmail(clean);
    setOwnerEmail(clean);
    return requestOtpApi(clean);
  }, []);

  const verifyOtp = useCallback(async (email: string, code: string) => {
    const clean = email.trim().toLowerCase();
    const tokens = await verifyOtpApi(clean, code, getDeviceLabel());
    setAccessToken(tokens.accessToken);
    await setRefreshToken(tokens.refreshToken);
    await setLastEmail(clean);
    setOwnerEmail(clean);
    setStatus('signed_in');
  }, []);

  const verifyTotp = useCallback(async (code: string) => {
    const tokens = await verifyTotpApi(code, getDeviceLabel());
    setAccessToken(tokens.accessToken);
    await setRefreshToken(tokens.refreshToken);
    setStatus('signed_in');
  }, []);

  const signOut = useCallback(async () => {
    await logoutApi();
    setAccessToken(null);
    await clearRefreshToken();
    setStatus('signed_out');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, ownerEmail, requestOtp, verifyOtp, verifyTotp, signOut }),
    [status, ownerEmail, requestOtp, verifyOtp, verifyTotp, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
