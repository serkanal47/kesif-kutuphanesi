import AsyncStorage from '@react-native-async-storage/async-storage';
import { AddedDiscoveryItem, DeletedWord, DiscoveryCard } from '../types';

const KEYS = {
  KNOWN_CARDS: '@kesif_kutuphanesi/v1/known_cards',
  DELETED_WORDS: '@kesif_kutuphanesi/v1/deleted_words',
  ADDED_DISCOVERY: '@kesif_kutuphanesi/v1/added_discovery',
} as const;

export interface LocalPersistedState {
  knownCards: DiscoveryCard[];
  deletedWords: DeletedWord[];
  addedDiscovery: AddedDiscoveryItem[];
}

export const loadLocalState = async (): Promise<LocalPersistedState> => {
  try {
    const pairs = await AsyncStorage.multiGet([
      KEYS.KNOWN_CARDS,
      KEYS.DELETED_WORDS,
      KEYS.ADDED_DISCOVERY,
    ]);

    const parseJson = <T,>(raw: string | null): T[] => {
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    return {
      knownCards: parseJson<DiscoveryCard>(pairs[0][1]),
      deletedWords: parseJson<DeletedWord>(pairs[1][1]),
      addedDiscovery: parseJson<AddedDiscoveryItem>(pairs[2][1]),
    };
  } catch {
    return { knownCards: [], deletedWords: [], addedDiscovery: [] };
  }
};

export const saveKnownCardsLocal = async (cards: DiscoveryCard[]): Promise<void> => {
  await AsyncStorage.setItem(KEYS.KNOWN_CARDS, JSON.stringify(cards));
};

export const saveDeletedWordsLocal = async (words: DeletedWord[]): Promise<void> => {
  await AsyncStorage.setItem(KEYS.DELETED_WORDS, JSON.stringify(words));
};

export const saveAddedDiscoveryLocal = async (
  items: AddedDiscoveryItem[],
): Promise<void> => {
  await AsyncStorage.setItem(KEYS.ADDED_DISCOVERY, JSON.stringify(items));
};
