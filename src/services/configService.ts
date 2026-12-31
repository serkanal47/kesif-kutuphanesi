import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const GEMINI_KEY_STORAGE = 'kesif_gemini_api_key';
const GEMINI_PROXY_STORAGE = 'kesif_gemini_proxy_url';

export const DEFAULT_TEXT_MODEL =
  process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL || 'gemini-3-flash-preview';

export const DEFAULT_IMAGE_MODEL =
  process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image';

let cachedApiKey: string | null = null;
let cachedProxyUrl: string | null = null;

export const getGeminiApiKey = async (): Promise<string> => {
  if (cachedApiKey !== null) return cachedApiKey;

  try {
    if (Platform.OS !== 'web') {
      const stored = await SecureStore.getItemAsync(GEMINI_KEY_STORAGE);
      if (stored && stored.trim().length > 0) {
        cachedApiKey = stored.trim();
        return cachedApiKey;
      }
    }
  } catch {
    // Fallback to env variable when SecureStore is unavailable
  }

  const envKey = (process.env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();
  cachedApiKey = envKey;
  return envKey;
};

export const saveGeminiApiKey = async (apiKey: string): Promise<void> => {
  const trimmed = apiKey.trim();
  cachedApiKey = trimmed;
  if (Platform.OS !== 'web') {
    if (trimmed) {
      await SecureStore.setItemAsync(GEMINI_KEY_STORAGE, trimmed, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } else {
      await SecureStore.deleteItemAsync(GEMINI_KEY_STORAGE);
    }
  }
};

export const clearGeminiApiKey = async (): Promise<void> => {
  cachedApiKey = (process.env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();
  if (Platform.OS !== 'web') {
    await SecureStore.deleteItemAsync(GEMINI_KEY_STORAGE);
  }
};

export const getGeminiProxyUrl = async (): Promise<string> => {
  if (cachedProxyUrl !== null) return cachedProxyUrl;

  try {
    if (Platform.OS !== 'web') {
      const stored = await SecureStore.getItemAsync(GEMINI_PROXY_STORAGE);
      if (stored && stored.trim().length > 0) {
        cachedProxyUrl = stored.trim().replace(/\/+$/, '');
        return cachedProxyUrl;
      }
    }
  } catch {
    // Ignore secure store errors
  }

  const envProxy = (process.env.EXPO_PUBLIC_GEMINI_PROXY_URL || '')
    .trim()
    .replace(/\/+$/, '');
  cachedProxyUrl = envProxy;
  return envProxy;
};

export const saveGeminiProxyUrl = async (proxyUrl: string): Promise<void> => {
  const trimmed = proxyUrl.trim().replace(/\/+$/, '');
  cachedProxyUrl = trimmed;
  if (Platform.OS !== 'web') {
    if (trimmed) {
      await SecureStore.setItemAsync(GEMINI_PROXY_STORAGE, trimmed, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
    } else {
      await SecureStore.deleteItemAsync(GEMINI_PROXY_STORAGE);
    }
  }
};

export const isAiConfigured = async (): Promise<boolean> => {
  const [key, proxy] = await Promise.all([getGeminiApiKey(), getGeminiProxyUrl()]);
  return Boolean(key || proxy);
};

export const getFirebaseEnvConfig = () => {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) return null;

  return {
    apiKey,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
};

export const APP_COLLECTION_ID =
  process.env.EXPO_PUBLIC_APP_ID || 'discovery-kids-pro-v6';
