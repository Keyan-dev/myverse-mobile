import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const REFRESH_TOKEN_KEY = 'myverse_refresh_token_v1';
const LAST_EMAIL_KEY = 'myverse_last_owner_email_v1';

let memoryRefreshToken: string | null = null;

function canUseSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

export async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (memoryRefreshToken) return memoryRefreshToken;
    if (canUseSessionStorage()) {
      const stored = window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
      memoryRefreshToken = stored;
      return stored;
    }
    return null;
  }
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function setRefreshToken(token: string): Promise<void> {
  memoryRefreshToken = token;
  if (Platform.OS === 'web') {
    if (canUseSessionStorage()) {
      window.sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function clearRefreshToken(): Promise<void> {
  memoryRefreshToken = null;
  if (Platform.OS === 'web') {
    if (canUseSessionStorage()) {
      window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

export async function getLastEmail(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return canUseSessionStorage() ? window.sessionStorage.getItem(LAST_EMAIL_KEY) : null;
  }
  return SecureStore.getItemAsync(LAST_EMAIL_KEY);
}

export async function setLastEmail(email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean) return;
  if (Platform.OS === 'web') {
    if (canUseSessionStorage()) window.sessionStorage.setItem(LAST_EMAIL_KEY, clean);
    return;
  }
  await SecureStore.setItemAsync(LAST_EMAIL_KEY, clean);
}
