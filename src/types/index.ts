export type CategoryId =
  | 'hayvanlar'
  | 'doga'
  | 'meslekler'
  | 'duygular'
  | 'vucudumuz'
  | 'bilim_teknoloji'
  | 'archaeology'
  | 'legenderis'
  | 'yapilar'
  | 'meyveler'
  | 'sebzeler'
  | 'tarim_bitkiler'
  | 'sanat_kultur'
  | 'spor'
  | 'gida_besin'
  | 'esyalar'
  | 'tasitlar'
  | 'uzay';

export interface Category {
  id: CategoryId;
  name: string;
  color: string;
  textColor: string;
  lightBg: string;
}

export interface WordSeed {
  tr: string;
  en?: string;
  ku?: string;
}

export interface DiscoveryCard {
  id: string;
  name: string;
  name_en: string;
  name_ku: string;
  description: string;
  classification_or_origin: string;
  location_or_function: string;
  distinctive_feature: string;
  fascinating_detail: string;
  imageUrl: string;
  category: CategoryId;
  timestamp?: number;
}

export type NewDiscoveryCard = Omit<DiscoveryCard, 'id'>;

export interface DeletedWord {
  id?: string;
  name: string;
  timestamp?: number;
}

export interface AddedDiscoveryItem {
  id: string;
  tr: string;
  name?: string;
  en?: string;
  ku?: string;
  category: CategoryId;
  timestamp?: number;
}

export interface DiscoveryListItem {
  id?: string;
  tr: string;
  en?: string;
  ku?: string;
  categoryId: CategoryId;
  categoryName: string;
  isCustom: boolean;
}

export interface CategoryProgress {
  learned: number;
  total: number;
  percent: number;
}

export interface LevelInfo {
  level: number;
  title: string;
  currentXP: number;
  cardsPerLevel: number;
  progressToNext: number;
}

export type QuizType =
  | 'test_translation'
  | 'test_visual'
  | 'test_feature'
  | 'test_detail';

export type MagicMode = QuizType | 'riddle' | null;

export interface QuizQuestion {
  card: DiscoveryCard;
  question: string;
  options: string[];
  answer: string;
  isImageOption: boolean;
}

export interface RiddleData {
  text: string;
  answerCard: DiscoveryCard;
}

export interface BackupData {
  knownCards: Omit<DiscoveryCard, 'id'>[];
  deletedWords: Omit<DeletedWord, 'id'>[];
  addedDiscovery: Omit<AddedDiscoveryItem, 'id'>[];
  exportDate: string;
  appVersion?: string;
}

export interface ImportPreview {
  newKnown: Partial<DiscoveryCard & { tr?: string }>[];
  newDeleted: Partial<DeletedWord>[];
  newDiscovery: Partial<AddedDiscoveryItem>[];
}

export interface AppUser {
  uid: string;
  isAnonymous: boolean;
}
