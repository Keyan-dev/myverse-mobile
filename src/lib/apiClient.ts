import {
  authTokensDtoSchema,
  type AuthTokensDto,
  otpRequestSchema,
  otpVerifySchema,
  refreshSessionSchema,
  totpVerifySchema,
} from '@myverse/contracts';
import { API_BASE_URL } from './env';
import { clearRefreshToken, getRefreshToken, setRefreshToken } from './tokenStorage';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let accessTokenInMemory: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onSessionLost: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessTokenInMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenInMemory;
}

export function registerSessionLostHandler(handler: (() => void) | null): void {
  onSessionLost = handler;
}

function extractErrorMessage(payload: unknown, status: number): { message: string; code?: string } {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    const errObj = record.error && typeof record.error === 'object' ? (record.error as Record<string, unknown>) : null;
    const msg =
      typeof errObj?.message === 'string'
        ? errObj.message
        : typeof record.message === 'string'
          ? record.message
          : typeof record.error === 'string'
            ? record.error
            : null;
    const code = typeof errObj?.code === 'string' ? errObj.code : undefined;
    if (msg) return { message: msg, code };
  }
  if (status === 429) return { message: 'Too many attempts. Please wait a bit before trying again.' };
  if (status === 401) return { message: 'Invalid or expired sign-in code.' };
  return { message: `Request failed (${status}).` };
}

async function rawFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `${API_BASE_URL}${path}`;
  try {
    return await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError('Unable to reach MyVerse server. Check your connection.', 0, 'OFFLINE');
  }
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const storedRefresh = await getRefreshToken();
    if (!storedRefresh) {
      accessTokenInMemory = null;
      return null;
    }

    const parsed = refreshSessionSchema.safeParse({ refreshToken: storedRefresh });
    if (!parsed.success) {
      await clearRefreshToken();
      accessTokenInMemory = null;
      return null;
    }

    try {
      const res = await rawFetch('/api/auth/refresh', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          await clearRefreshToken();
          accessTokenInMemory = null;
          onSessionLost?.();
        }
        return null;
      }
      const data = await parseJsonSafe(res);
      const tokens = authTokensDtoSchema.parse(data);
      accessTokenInMemory = tokens.accessToken;
      await setRefreshToken(tokens.refreshToken);
      return tokens.accessToken;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = true, headers, ...rest } = options;

  const makeCall = (token: string | null) =>
    rawFetch(path, {
      ...rest,
      headers: {
        ...(headers ?? {}),
        ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

  let res = await makeCall(auth ? accessTokenInMemory : null);

  if (auth && res.status === 401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      res = await makeCall(nextToken);
    }
  }

  const payload = await parseJsonSafe(res);
  if (!res.ok) {
    const { message, code } = extractErrorMessage(payload, res.status);
    throw new ApiError(message, res.status, code);
  }

  return payload as T;
}

export async function requestOtpApi(email: string): Promise<{ message: string; expiresInSeconds?: number }> {
  const body = otpRequestSchema.parse({ email });
  return apiRequest('/api/auth/otp/request', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(body),
  });
}

export async function verifyOtpApi(
  email: string,
  code: string,
  deviceLabel: string
): Promise<AuthTokensDto> {
  const body = otpVerifySchema.parse({ email, code, deviceLabel });
  const data = await apiRequest<unknown>('/api/auth/otp/verify', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(body),
  });
  return authTokensDtoSchema.parse(data);
}

export async function verifyTotpApi(code: string, deviceLabel: string): Promise<AuthTokensDto> {
  const body = totpVerifySchema.parse({ code, deviceLabel });
  const data = await apiRequest<unknown>('/api/auth/totp/verify', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(body),
  });
  return authTokensDtoSchema.parse(data);
}

export async function logoutApi(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // Always clear local credentials even if the server is offline.
  }
}
