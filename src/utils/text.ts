import * as Crypto from 'expo-crypto';
import { DiscoveryCard } from '../types';

export const normalizeName = (name?: string | null): string => {
  if (!name) return '';
  return name.toString().toLocaleLowerCase('tr-TR').trim();
};

export const maskNameInText = (
  text: string | undefined,
  card: Pick<DiscoveryCard, 'name' | 'name_en' | 'name_ku'>,
): string => {
  if (!text) return '';
  let masked = text;
  const namesToMask = [card.name, card.name_en, card.name_ku].filter(Boolean);

  namesToMask.forEach((name) => {
    try {
      const escapedName = name.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\b${escapedName}\\w*\\b`, 'gi');
      masked = masked.replace(regex, '***');
    } catch {
      masked = masked.split(name).join('***');
    }
  });

  return masked;
};

export const createId = (): string => {
  try {
    return Crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  }
};
