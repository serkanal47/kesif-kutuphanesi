import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { BASE_WORDS } from '../constants/baseWords';
import { CATEGORIES, getCategoryById } from '../constants/categories';
import { getLevelInfo } from '../constants/levels';
import { getOfflineCard } from '../data/catalog';
import { exportBackupFile, pickAndParseBackupFile } from '../services/backupService';
import { isAiConfigured } from '../services/configService';
import {
  cloudAddDeletedWord,
  cloudAddDiscoveryItem,
  cloudAddKnownCard,
  cloudDeleteDeletedWord,
  cloudDeleteDiscoveryItem,
  cloudDeleteKnownCard,
  cloudResetKnownCards,
  initFirebaseAuth,
  isFirebaseEnabled,
  subscribeToUserCloudData,
} from '../services/firebaseService';
import {
  generateBulkCustomWords,
  generateCustomCardData,
} from '../services/geminiService';
import {
  clearAllLocalCardImages,
  compressImageToDataUri,
  deleteLocalCardImage,
  persistImageLocally,
} from '../services/imageService';
import { AppState } from 'react-native';
import {
  handleAppStateAudio,
  loadSoundPrefs,
  playSfx as playSoundEffect,
  saveSoundPrefs,
  setAmbientCategory,
  setAmbientDucked,
  SfxName,
} from '../services/soundService';
import { speakTurkish, stopSpeech } from '../services/speechService';
import {
  loadLocalState,
  saveAddedDiscoveryLocal,
  saveDeletedWordsLocal,
  saveKnownCardsLocal,
} from '../services/storageService';
import {
  AddedDiscoveryItem,
  AppUser,
  CategoryId,
  CategoryProgress,
  DeletedWord,
  DiscoveryCard,
  DiscoveryListItem,
  ImportPreview,
  LevelInfo,
  NewDiscoveryCard,
} from '../types';
import { hapticError, hapticSuccess } from '../utils/haptics';
import { createId, normalizeName } from '../utils/text';

type ParentalAction = 'settings' | 'reset' | null;

interface AppContextValue {
  user: AppUser | null;
  isHydrated: boolean;
  isCloudMode: boolean;
  isAiReady: boolean;
  refreshAiStatus: () => Promise<void>;

  knownCards: DiscoveryCard[];
  deletedWords: DeletedWord[];
  addedDiscovery: AddedDiscoveryItem[];
  categoryProgresses: Record<CategoryId, CategoryProgress>;
  discoveryList: DiscoveryListItem[];
  levelInfo: LevelInfo;

  isSaving: boolean;
  toastMessage: string | null;
  showToast: (text: string) => void;

  showProfile: boolean;
  setShowProfile: (v: boolean) => void;
  showConfirmReset: boolean;
  setShowConfirmReset: (v: boolean) => void;
  showSettings: boolean;
  setShowSettings: (v: boolean) => void;
  parentalAction: ParentalAction;
  requestParentalGate: (action: Exclude<ParentalAction, null>) => void;
  closeParentalGate: () => void;
  completeParentalGate: () => void;

  importPreview: ImportPreview | null;
  setImportPreview: (preview: ImportPreview | null) => void;

  isNameForbidden: (name: string) => boolean;
  getForbiddenNames: () => string[];

  saveCardToKnown: (card: NewDiscoveryCard) => Promise<boolean>;
  moveCardToDiscovery: (card: DiscoveryCard) => Promise<void>;
  moveWordToLearned: (item: DiscoveryListItem) => Promise<void>;
  completeDeleteWord: (item: { name?: string; tr?: string; imageUrl?: string }) => Promise<void>;
  addBulkWordsToDiscovery: (promptText: string, categoryId: CategoryId) => Promise<boolean>;
  resetAllMemory: () => Promise<void>;
  handleExportBackup: () => Promise<void>;
  handlePickImportBackup: () => Promise<void>;
  executeImportBackup: () => Promise<void>;

  playAudio: (text: string, onSpeakingChange?: (speaking: boolean) => void) => Promise<void>;
  stopAudio: () => Promise<void>;

  sfxEnabled: boolean;
  ambientEnabled: boolean;
  activeAmbientCategory: CategoryId | null;
  toggleSfx: () => void;
  toggleAmbient: () => void;
  toggleMasterSound: () => void;
  setActiveAmbientCategory: (categoryId: CategoryId | null) => void;
  playSfx: (name: SfxName) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isAiReady, setIsAiReady] = useState(false);

  const [knownCards, setKnownCards] = useState<DiscoveryCard[]>([]);
  const [deletedWords, setDeletedWords] = useState<DeletedWord[]>([]);
  const [addedDiscovery, setAddedDiscovery] = useState<AddedDiscoveryItem[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [parentalAction, setParentalAction] = useState<ParentalAction>(null);
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [activeAmbientCategory, setActiveAmbientCategoryState] =
    useState<CategoryId | null>(null);

  const forbiddenBuffer = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isCloudMode = Boolean(isFirebaseEnabled() && user && user.uid !== 'local_user');

  const showToast = useCallback((text: string) => {
    setToastMessage(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3800);
  }, []);

  const refreshAiStatus = useCallback(async () => {
    const configured = await isAiConfigured();
    setIsAiReady(configured);
  }, []);

  useEffect(() => {
    refreshAiStatus();
    loadSoundPrefs().then((prefs) => {
      setSfxEnabled(prefs.sfxEnabled);
      setAmbientEnabled(prefs.ambientEnabled);
    });

    const sub = AppState.addEventListener('change', (nextState) => {
      handleAppStateAudio(nextState === 'active');
    });

    return () => {
      sub.remove();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      stopSpeech();
      handleAppStateAudio(false);
    };
  }, [refreshAiStatus]);

  useEffect(() => {
    const unsub = initFirebaseAuth((usr) => {
      setUser(usr);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;

    if (!isFirebaseEnabled() || user.uid === 'local_user') {
      let active = true;
      loadLocalState().then((local) => {
        if (!active) return;
        setKnownCards(local.knownCards);
        setDeletedWords(local.deletedWords);
        setAddedDiscovery(local.addedDiscovery);
        forbiddenBuffer.current = new Set(
          local.knownCards.map((c) => normalizeName(c.name)),
        );
        setIsHydrated(true);
      });
      return () => {
        active = false;
      };
    }

    const unsub = subscribeToUserCloudData(user.uid, {
      onKnownCards: (cards) => {
        setKnownCards(cards);
        forbiddenBuffer.current = new Set(cards.map((c) => normalizeName(c.name)));
        setIsHydrated(true);
      },
      onDeletedWords: (words) => setDeletedWords(words),
      onAddedDiscovery: (items) => setAddedDiscovery(items),
    });

    return () => unsub();
  }, [user]);

  const syncLocalKnown = useCallback(
    (updater: (prev: DiscoveryCard[]) => DiscoveryCard[]) => {
      setKnownCards((prev) => {
        const next = updater(prev);
        saveKnownCardsLocal(next).catch(() => {});
        return next;
      });
    },
    [],
  );

  const syncLocalDeleted = useCallback(
    (updater: (prev: DeletedWord[]) => DeletedWord[]) => {
      setDeletedWords((prev) => {
        const next = updater(prev);
        saveDeletedWordsLocal(next).catch(() => {});
        return next;
      });
    },
    [],
  );

  const syncLocalAdded = useCallback(
    (updater: (prev: AddedDiscoveryItem[]) => AddedDiscoveryItem[]) => {
      setAddedDiscovery((prev) => {
        const next = updater(prev);
        saveAddedDiscoveryLocal(next).catch(() => {});
        return next;
      });
    },
    [],
  );

  const categoryProgresses = useMemo(() => {
    const progressMap = {} as Record<CategoryId, CategoryProgress>;
    CATEGORIES.forEach((cat) => {
      const catId = cat.id;
      const learnedCards = knownCards.filter((c) => c.category === catId);
      const learnedCount = learnedCards.length;

      const presetNames = [
        ...new Set((BASE_WORDS[catId] || []).map((item) => normalizeName(item.tr))),
      ];
      const activePresetsCount = presetNames.filter(
        (name) => !deletedWords.some((hw) => normalizeName(hw.name) === name),
      ).length;
      const customPoolUnlearnedCount = addedDiscovery.filter(
        (c) =>
          c.category === catId &&
          !knownCards.some((k) => normalizeName(k.name) === normalizeName(c.tr)),
      ).length;
      const customLearnedCount = learnedCards.filter(
        (c) => !presetNames.includes(normalizeName(c.name)),
      ).length;

      const displayTotal =
        activePresetsCount + customPoolUnlearnedCount + customLearnedCount;
      const percent =
        displayTotal > 0
          ? Math.min((learnedCount / displayTotal) * 100, 100)
          : learnedCount > 0
            ? 100
            : 0;

      progressMap[catId] = {
        learned: learnedCount,
        total: displayTotal || 1,
        percent,
      };
    });
    return progressMap;
  }, [knownCards, deletedWords, addedDiscovery]);

  const discoveryList = useMemo<DiscoveryListItem[]>(() => {
    const poolMap = new Map<string, DiscoveryListItem>();

    CATEGORIES.forEach((cat) => {
      const defs = BASE_WORDS[cat.id] || [];
      defs.forEach((d) => {
        const lowerName = normalizeName(d.tr);
        const uniqueKey = `${cat.id}_${lowerName}`;
        const offline = getOfflineCard(cat.id, d.tr);
        poolMap.set(uniqueKey, {
          ...d,
          en: d.en || offline?.en,
          ku: d.ku || offline?.ku,
          categoryId: cat.id,
          categoryName: cat.name,
          isCustom: false,
        });
      });
    });

    addedDiscovery.forEach((c) => {
      const trName = c.tr || c.name || '';
      const lowerName = normalizeName(trName);
      const cat = getCategoryById(c.category);
      const uniqueKey = `custom_${c.id || lowerName}`;
      poolMap.set(uniqueKey, {
        tr: trName,
        en: c.en || trName,
        ku: c.ku || 'Kurdî',
        categoryId: cat.id,
        categoryName: cat.name,
        isCustom: true,
        id: c.id,
      });
    });

    return Array.from(poolMap.values()).filter((item) => {
      const lowerName = normalizeName(item.tr);
      const isKnown = knownCards.some((k) => normalizeName(k.name) === lowerName);
      const isDeleted = deletedWords.some((h) => normalizeName(h.name) === lowerName);
      return !isKnown && !isDeleted;
    });
  }, [knownCards, deletedWords, addedDiscovery]);

  const levelInfo = useMemo(() => getLevelInfo(knownCards.length), [knownCards.length]);

  const isNameForbidden = useCallback(
    (name: string) => forbiddenBuffer.current.has(normalizeName(name)),
    [],
  );

  const getForbiddenNames = useCallback(() => {
    const deletedNames = deletedWords.map((hw) => normalizeName(hw.name));
    const localForbidden = Array.from(forbiddenBuffer.current);
    return [...new Set([...deletedNames, ...localForbidden])];
  }, [deletedWords]);

  const saveCardToKnown = useCallback(
    async (cardToSave: NewDiscoveryCard): Promise<boolean> => {
      if (isSaving) return false;
      const lowercaseName = normalizeName(cardToSave.name);

      if (forbiddenBuffer.current.has(lowercaseName)) {
        showToast('Bu kelimeyi zaten ezberledik!');
        return false;
      }

      setIsSaving(true);
      forbiddenBuffer.current.add(lowercaseName);

      const currentLvl = getLevelInfo(knownCards.length);
      const nextLvl = getLevelInfo(knownCards.length + 1);

      if (nextLvl.level > currentLvl.level) {
        showToast(`🌟 TEBRİKLER! Yeni Ünvanın: ${nextLvl.title}`);
        playSoundEffect('level_up');
      } else {
        showToast(`✨ Bilgilerine eklendi: ${cardToSave.name}`);
        playSoundEffect('save_sparkle');
      }
      hapticSuccess();

      try {
        const newId = createId();
        const timestamp = Date.now();

        if (isCloudMode && user) {
          const compressedDataUri = await compressImageToDataUri(cardToSave.imageUrl);
          await cloudAddKnownCard(user.uid, {
            ...cardToSave,
            imageUrl: compressedDataUri,
            timestamp,
          });

          const matchedCustoms = addedDiscovery.filter(
            (c) => normalizeName(c.tr || c.name) === lowercaseName,
          );
          for (const mc of matchedCustoms) {
            if (mc.id) await cloudDeleteDiscoveryItem(user.uid, mc.id);
          }

          const matchedDeleteds = deletedWords.filter(
            (d) => normalizeName(d.name) === lowercaseName,
          );
          for (const md of matchedDeleteds) {
            if (md.id) await cloudDeleteDeletedWord(user.uid, md.id);
          }
        } else {
          const localImageUri = await persistImageLocally(cardToSave.imageUrl, newId);
          const fullCard: DiscoveryCard = {
            ...cardToSave,
            id: newId,
            imageUrl: localImageUri,
            timestamp,
          };

          syncLocalKnown((prev) => {
            if (prev.some((c) => normalizeName(c.name) === lowercaseName)) return prev;
            return [...prev, fullCard];
          });
          syncLocalAdded((prev) =>
            prev.filter((c) => normalizeName(c.tr || c.name) !== lowercaseName),
          );
          syncLocalDeleted((prev) =>
            prev.filter((d) => normalizeName(d.name) !== lowercaseName),
          );
        }

        return true;
      } catch {
        forbiddenBuffer.current.delete(lowercaseName);
        hapticError();
        showToast('Kaydedilirken küçük bir pürüz çıktı!');
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [
      isSaving,
      knownCards.length,
      isCloudMode,
      user,
      addedDiscovery,
      deletedWords,
      showToast,
      syncLocalKnown,
      syncLocalAdded,
      syncLocalDeleted,
    ],
  );

  const moveCardToDiscovery = useCallback(
    async (card: DiscoveryCard) => {
      const lowerName = normalizeName(card.name);
      try {
        const isBaseWord = Object.values(BASE_WORDS)
          .flat()
          .some((w) => normalizeName(w.tr) === lowerName);

        if (isCloudMode && user) {
          await cloudDeleteKnownCard(user.uid, card.id);
          const matchedDeleteds = deletedWords.filter(
            (d) => normalizeName(d.name) === lowerName,
          );
          for (const md of matchedDeleteds) {
            if (md.id) await cloudDeleteDeletedWord(user.uid, md.id);
          }
          if (!isBaseWord) {
            const alreadyInDiscovery = addedDiscovery.some(
              (c) => normalizeName(c.tr || c.name) === lowerName,
            );
            if (!alreadyInDiscovery) {
              await cloudAddDiscoveryItem(user.uid, {
                tr: card.name,
                en: card.name_en,
                ku: card.name_ku,
                category: card.category,
                timestamp: Date.now(),
              });
            }
          }
        } else {
          deleteLocalCardImage(card.imageUrl);
          syncLocalKnown((prev) => prev.filter((c) => c.id !== card.id));
          syncLocalDeleted((prev) =>
            prev.filter((d) => normalizeName(d.name) !== lowerName),
          );
          if (!isBaseWord) {
            syncLocalAdded((prev) => {
              if (prev.some((c) => normalizeName(c.tr || c.name) === lowerName)) {
                return prev;
              }
              return [
                ...prev,
                {
                  id: createId(),
                  tr: card.name,
                  en: card.name_en,
                  ku: card.name_ku,
                  category: card.category,
                  timestamp: Date.now(),
                },
              ];
            });
          }
        }
        forbiddenBuffer.current.delete(lowerName);
        hapticSuccess();
        showToast(`"${card.name}" Keşfedilecekler listesine taşındı.`);
      } catch {
        hapticError();
        showToast('Taşıma işlemi başarısız.');
      }
    },
    [
      isCloudMode,
      user,
      deletedWords,
      addedDiscovery,
      syncLocalKnown,
      syncLocalDeleted,
      syncLocalAdded,
      showToast,
    ],
  );

  const moveWordToLearned = useCallback(
    async (item: DiscoveryListItem) => {
      if (isSaving) return;
      setIsSaving(true);
      const lowerName = normalizeName(item.tr);
      showToast(`"${item.tr}" için görsel ve bilgiler hazırlanıyor...`);

      try {
        const generatedCard = await generateCustomCardData(item.tr, item.categoryId);
        const cardToSave: NewDiscoveryCard = {
          ...generatedCard,
          name: item.tr,
          name_en: generatedCard.name_en || item.en || 'Object',
          name_ku: generatedCard.name_ku || item.ku || 'Kurdî',
          timestamp: Date.now(),
        };

        if (isCloudMode && user) {
          const compressed = await compressImageToDataUri(cardToSave.imageUrl);
          await cloudAddKnownCard(user.uid, { ...cardToSave, imageUrl: compressed });

          const docsToRemoveFromDiscovery = addedDiscovery.filter(
            (c) => normalizeName(c.tr || c.name) === lowerName,
          );
          for (const d of docsToRemoveFromDiscovery) {
            if (d.id) await cloudDeleteDiscoveryItem(user.uid, d.id);
          }

          const docsToRemoveFromDeleted = deletedWords.filter(
            (d) => normalizeName(d.name) === lowerName,
          );
          for (const d of docsToRemoveFromDeleted) {
            if (d.id) await cloudDeleteDeletedWord(user.uid, d.id);
          }
        } else {
          const newId = createId();
          const localImageUri = await persistImageLocally(cardToSave.imageUrl, newId);
          syncLocalKnown((prev) => {
            if (prev.some((c) => normalizeName(c.name) === lowerName)) return prev;
            return [...prev, { ...cardToSave, id: newId, imageUrl: localImageUri }];
          });
          syncLocalAdded((prev) =>
            prev.filter((c) => normalizeName(c.tr || c.name) !== lowerName),
          );
          syncLocalDeleted((prev) =>
            prev.filter((d) => normalizeName(d.name) !== lowerName),
          );
        }

        forbiddenBuffer.current.add(lowerName);
        hapticSuccess();
        showToast(`✅ "${item.tr}" Öğrenilmişler listesine taşındı.`);
      } catch (err) {
        hapticError();
        if (err instanceof Error && err.message === 'MISSING_API_KEY') {
          showToast('Yapay zeka anahtarı gerekli. Ayarlardan ekleyebilirsiniz.');
        } else {
          showToast(`❌ "${item.tr}" taşınamadı.`);
        }
      } finally {
        setIsSaving(false);
      }
    },
    [
      isSaving,
      isCloudMode,
      user,
      addedDiscovery,
      deletedWords,
      syncLocalKnown,
      syncLocalAdded,
      syncLocalDeleted,
      showToast,
    ],
  );

  const completeDeleteWord = useCallback(
    async (item: { name?: string; tr?: string; imageUrl?: string }) => {
      const nameToUse = item.name || item.tr || '';
      const lowerName = normalizeName(nameToUse);
      if (!lowerName) return;

      try {
        if (isCloudMode && user) {
          const docsToRemoveFromKnown = knownCards.filter(
            (c) => normalizeName(c.name) === lowerName,
          );
          for (const k of docsToRemoveFromKnown) {
            if (k.id) await cloudDeleteKnownCard(user.uid, k.id);
          }

          const docsToRemoveFromDiscovery = addedDiscovery.filter(
            (c) => normalizeName(c.tr || c.name) === lowerName,
          );
          for (const d of docsToRemoveFromDiscovery) {
            if (d.id) await cloudDeleteDiscoveryItem(user.uid, d.id);
          }

          const isAlreadyDeleted = deletedWords.some(
            (d) => normalizeName(d.name) === lowerName,
          );
          if (!isAlreadyDeleted) {
            await cloudAddDeletedWord(user.uid, { name: lowerName, timestamp: Date.now() });
          }
        } else {
          knownCards
            .filter((c) => normalizeName(c.name) === lowerName)
            .forEach((c) => deleteLocalCardImage(c.imageUrl));

          syncLocalKnown((prev) =>
            prev.filter((c) => normalizeName(c.name) !== lowerName),
          );
          syncLocalAdded((prev) =>
            prev.filter((c) => normalizeName(c.tr || c.name) !== lowerName),
          );
          syncLocalDeleted((prev) => {
            if (!prev.some((d) => normalizeName(d.name) === lowerName)) {
              return [...prev, { name: lowerName, timestamp: Date.now() }];
            }
            return prev;
          });
        }
        forbiddenBuffer.current.delete(lowerName);
        hapticSuccess();
        showToast(`🗑️ "${nameToUse}" tamamen silindi.`);
      } catch {
        hapticError();
        showToast('Silme işlemi başarısız.');
      }
    },
    [
      isCloudMode,
      user,
      knownCards,
      addedDiscovery,
      deletedWords,
      syncLocalKnown,
      syncLocalAdded,
      syncLocalDeleted,
      showToast,
    ],
  );

  const addBulkWordsToDiscovery = useCallback(
    async (promptText: string, categoryId: CategoryId): Promise<boolean> => {
      const trimmed = promptText.trim();
      if (!trimmed) return false;

      showToast('İsteğine uygun kelimeler taranıyor...');
      try {
        const generatedWords = await generateBulkCustomWords(trimmed, categoryId);
        if (!Array.isArray(generatedWords) || generatedWords.length === 0) {
          showToast('Uygun kelime bulunamadı.');
          return false;
        }

        const normalizedKnown = new Set(knownCards.map((c) => normalizeName(c.name)));
        const normalizedAdded = new Set(
          addedDiscovery.map((c) => normalizeName(c.tr || c.name)),
        );
        const normalizedBase = new Set(
          Object.values(BASE_WORDS)
            .flat()
            .map((w) => normalizeName(w.tr)),
        );

        const wordsToAdd: Array<{ tr: string; en: string; ku: string }> = [];
        const wordsToRemoveFromDeleted: string[] = [];
        const newlyAddedNames = new Set<string>();

        for (const w of generatedWords) {
          if (!w.tr) continue;
          const lowerName = normalizeName(w.tr);
          if (newlyAddedNames.has(lowerName)) continue;
          newlyAddedNames.add(lowerName);
          if (normalizedKnown.has(lowerName)) continue;

          const isDeleted = deletedWords.some((d) => normalizeName(d.name) === lowerName);
          const isBase = normalizedBase.has(lowerName);
          const isAdded = normalizedAdded.has(lowerName);

          if (isDeleted) {
            wordsToRemoveFromDeleted.push(lowerName);
            if (!isBase && !isAdded) wordsToAdd.push(w);
          } else {
            if (isBase || isAdded) continue;
            wordsToAdd.push(w);
          }
        }

        if (wordsToAdd.length === 0 && wordsToRemoveFromDeleted.length === 0) {
          showToast('Tüm kelimeler zaten sözlüğünde kayıtlı veya sırada bekliyor!');
          return false;
        }

        if (isCloudMode && user) {
          const promises: Promise<unknown>[] = [];
          if (wordsToRemoveFromDeleted.length > 0) {
            deletedWords
              .filter((d) => wordsToRemoveFromDeleted.includes(normalizeName(d.name)))
              .forEach((d) => {
                if (d.id) promises.push(cloudDeleteDeletedWord(user.uid, d.id));
              });
          }
          wordsToAdd.forEach((w) => {
            promises.push(
              cloudAddDiscoveryItem(user.uid, {
                tr: w.tr,
                en: w.en,
                ku: w.ku || 'Kurdî',
                category: categoryId,
                timestamp: Date.now(),
              }),
            );
          });
          await Promise.all(promises);
        } else {
          if (wordsToRemoveFromDeleted.length > 0) {
            syncLocalDeleted((prev) =>
              prev.filter((d) => !wordsToRemoveFromDeleted.includes(normalizeName(d.name))),
            );
          }
          if (wordsToAdd.length > 0) {
            const newItems: AddedDiscoveryItem[] = wordsToAdd.map((w) => ({
              id: createId(),
              tr: w.tr,
              en: w.en,
              ku: w.ku || 'Kurdî',
              category: categoryId,
              timestamp: Date.now(),
            }));
            syncLocalAdded((prev) => [...prev, ...newItems]);
          }
        }

        const totalProcessed = wordsToAdd.length + wordsToRemoveFromDeleted.length;
        hapticSuccess();
        showToast(`✅ ${totalProcessed} kelime başarıyla keşif listesine eklendi!`);
        return true;
      } catch (err) {
        hapticError();
        if (err instanceof Error && err.message === 'MISSING_API_KEY') {
          showToast('Yapay zeka anahtarı gerekli. Ayarlardan ekleyebilirsiniz.');
        } else {
          showToast('Eklenemedi, yapay zeka servisi meşgul olabilir.');
        }
        return false;
      }
    },
    [
      knownCards,
      addedDiscovery,
      deletedWords,
      isCloudMode,
      user,
      syncLocalDeleted,
      syncLocalAdded,
      showToast,
    ],
  );

  const resetAllMemory = useCallback(async () => {
    setShowConfirmReset(false);
    showToast('Hafıza temizleniyor...');
    try {
      if (isCloudMode && user) {
        await cloudResetKnownCards(user.uid);
      } else {
        clearAllLocalCardImages();
        syncLocalKnown(() => []);
      }
      forbiddenBuffer.current.clear();
      hapticSuccess();
      showToast('Tüm hafıza sıfırlandı! Yeni bir maceraya hazırsın. 🧹');
    } catch {
      hapticError();
      showToast('Sıfırlama işlemi tamamlanamadı.');
    }
  }, [isCloudMode, user, syncLocalKnown, showToast]);

  const handleExportBackup = useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await exportBackupFile({ knownCards, deletedWords, addedDiscovery });
      hapticSuccess();
      showToast('✅ Yedekleme dosyası paylaşıma hazır!');
    } catch {
      hapticError();
      showToast('❌ Yedekleme işlemi başarısız oldu.');
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, knownCards, deletedWords, addedDiscovery, showToast]);

  const handlePickImportBackup = useCallback(async () => {
    try {
      const preview = await pickAndParseBackupFile({
        knownCards,
        deletedWords,
        addedDiscovery,
      });
      if (preview) {
        setImportPreview(preview);
      }
    } catch {
      hapticError();
      showToast('❌ Dosya okunamadı veya format hatalı.');
    }
  }, [knownCards, deletedWords, addedDiscovery, showToast]);

  const executeImportBackup = useCallback(async () => {
    if (!importPreview) return;
    const previewToProcess = importPreview;
    setImportPreview(null);
    setIsSaving(true);
    showToast('Yedekler yükleniyor, lütfen bekleyin...');

    try {
      if (isCloudMode && user) {
        const promises: Promise<unknown>[] = [];
        for (const c of previewToProcess.newKnown) {
          const name = c.name || c.tr || 'Kelime';
          const compressed = c.imageUrl
            ? await compressImageToDataUri(c.imageUrl)
            : '';
          promises.push(
            cloudAddKnownCard(user.uid, {
              name,
              name_en: c.name_en || 'Object',
              name_ku: c.name_ku || 'Kurdî',
              description: c.description || '',
              classification_or_origin: c.classification_or_origin || 'Belirtilmemiş',
              location_or_function: c.location_or_function || 'Belirtilmemiş',
              distinctive_feature: c.distinctive_feature || 'Belirtilmemiş',
              fascinating_detail: c.fascinating_detail || 'Belirtilmemiş',
              imageUrl: compressed,
              category: getCategoryById(c.category).id,
              timestamp: c.timestamp || Date.now(),
            }),
          );
        }
        previewToProcess.newDeleted.forEach((d) => {
          if (d.name) {
            promises.push(
              cloudAddDeletedWord(user.uid, {
                name: normalizeName(d.name),
                timestamp: d.timestamp || Date.now(),
              }),
            );
          }
        });
        previewToProcess.newDiscovery.forEach((item) => {
          const tr = item.tr || item.name || '';
          if (tr) {
            promises.push(
              cloudAddDiscoveryItem(user.uid, {
                tr,
                en: item.en,
                ku: item.ku,
                category: getCategoryById(item.category).id,
                timestamp: item.timestamp || Date.now(),
              }),
            );
          }
        });
        await Promise.all(promises);
      } else {
        const newLocalCards: DiscoveryCard[] = [];
        for (const c of previewToProcess.newKnown) {
          const id = createId();
          const name = c.name || c.tr || 'Kelime';
          const imageUri = c.imageUrl
            ? await persistImageLocally(c.imageUrl, id)
            : '';
          newLocalCards.push({
            id,
            name,
            name_en: c.name_en || 'Object',
            name_ku: c.name_ku || 'Kurdî',
            description: c.description || '',
            classification_or_origin: c.classification_or_origin || 'Belirtilmemiş',
            location_or_function: c.location_or_function || 'Belirtilmemiş',
            distinctive_feature: c.distinctive_feature || 'Belirtilmemiş',
            fascinating_detail: c.fascinating_detail || 'Belirtilmemiş',
            imageUrl: imageUri,
            category: getCategoryById(c.category).id,
            timestamp: c.timestamp || Date.now(),
          });
        }

        const newLocalDeleted: DeletedWord[] = previewToProcess.newDeleted
          .filter((d) => Boolean(d.name))
          .map((d) => ({
            name: normalizeName(d.name),
            timestamp: d.timestamp || Date.now(),
          }));

        const newLocalDiscovery: AddedDiscoveryItem[] = previewToProcess.newDiscovery
          .filter((item) => Boolean(item.tr || item.name))
          .map((item) => ({
            id: createId(),
            tr: item.tr || item.name || '',
            en: item.en,
            ku: item.ku,
            category: getCategoryById(item.category).id,
            timestamp: item.timestamp || Date.now(),
          }));

        syncLocalKnown((prev) => [...prev, ...newLocalCards]);
        syncLocalDeleted((prev) => [...prev, ...newLocalDeleted]);
        syncLocalAdded((prev) => [...prev, ...newLocalDiscovery]);
      }

      hapticSuccess();
      showToast(
        `✅ İçe aktarma tamamlandı! ${previewToProcess.newKnown.length} yeni bilgi eklendi.`,
      );
    } catch {
      hapticError();
      showToast('❌ Yükleme sırasında veritabanı hatası oluştu.');
    } finally {
      setIsSaving(false);
    }
  }, [
    importPreview,
    isCloudMode,
    user,
    syncLocalKnown,
    syncLocalDeleted,
    syncLocalAdded,
    showToast,
  ]);

  const requestParentalGate = useCallback((action: Exclude<ParentalAction, null>) => {
    setParentalAction(action);
  }, []);

  const closeParentalGate = useCallback(() => {
    setParentalAction(null);
  }, []);

  const completeParentalGate = useCallback(() => {
    const action = parentalAction;
    setParentalAction(null);
    if (action === 'settings') {
      setShowSettings(true);
    } else if (action === 'reset') {
      setShowConfirmReset(true);
    }
  }, [parentalAction]);

  const toggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      saveSoundPrefs({ sfxEnabled: next, ambientEnabled });
      if (next) playSoundEffect('tap');
      return next;
    });
  }, [ambientEnabled]);

  const toggleAmbient = useCallback(() => {
    setAmbientEnabled((prev) => {
      const next = !prev;
      saveSoundPrefs({ sfxEnabled, ambientEnabled: next });
      return next;
    });
  }, [sfxEnabled]);

  const toggleMasterSound = useCallback(() => {
    const currentlyAnyOn = sfxEnabled || ambientEnabled;
    const next = !currentlyAnyOn;
    setSfxEnabled(next);
    setAmbientEnabled(next);
    saveSoundPrefs({ sfxEnabled: next, ambientEnabled: next });
    if (next) {
      playSoundEffect('category_select');
    }
  }, [sfxEnabled, ambientEnabled]);

  const setActiveAmbientCategory = useCallback((categoryId: CategoryId | null) => {
    setActiveAmbientCategoryState(categoryId);
    setAmbientCategory(categoryId).catch(() => {});
  }, []);

  const playSfx = useCallback((name: SfxName) => {
    playSoundEffect(name).catch(() => {});
  }, []);

  const playAudioWithDucking = useCallback(
    async (text: string, onSpeakingChange?: (speaking: boolean) => void) => {
      await speakTurkish(text, (speaking) => {
        setAmbientDucked(speaking);
        onSpeakingChange?.(speaking);
      });
    },
    [],
  );

  const stopAudioWithDucking = useCallback(async () => {
    setAmbientDucked(false);
    await stopSpeech();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      isHydrated,
      isCloudMode,
      isAiReady,
      refreshAiStatus,
      knownCards,
      deletedWords,
      addedDiscovery,
      categoryProgresses,
      discoveryList,
      levelInfo,
      isSaving,
      toastMessage,
      showToast,
      showProfile,
      setShowProfile,
      showConfirmReset,
      setShowConfirmReset,
      showSettings,
      setShowSettings,
      parentalAction,
      requestParentalGate,
      closeParentalGate,
      completeParentalGate,
      importPreview,
      setImportPreview,
      isNameForbidden,
      getForbiddenNames,
      saveCardToKnown,
      moveCardToDiscovery,
      moveWordToLearned,
      completeDeleteWord,
      addBulkWordsToDiscovery,
      resetAllMemory,
      handleExportBackup,
      handlePickImportBackup,
      executeImportBackup,
      playAudio: playAudioWithDucking,
      stopAudio: stopAudioWithDucking,
      sfxEnabled,
      ambientEnabled,
      activeAmbientCategory,
      toggleSfx,
      toggleAmbient,
      toggleMasterSound,
      setActiveAmbientCategory,
      playSfx,
    }),
    [
      user,
      isHydrated,
      isCloudMode,
      isAiReady,
      refreshAiStatus,
      knownCards,
      deletedWords,
      addedDiscovery,
      categoryProgresses,
      discoveryList,
      levelInfo,
      isSaving,
      toastMessage,
      showToast,
      showProfile,
      showConfirmReset,
      showSettings,
      parentalAction,
      requestParentalGate,
      closeParentalGate,
      completeParentalGate,
      importPreview,
      isNameForbidden,
      getForbiddenNames,
      saveCardToKnown,
      moveCardToDiscovery,
      moveWordToLearned,
      completeDeleteWord,
      addBulkWordsToDiscovery,
      resetAllMemory,
      handleExportBackup,
      handlePickImportBackup,
      executeImportBackup,
      playAudioWithDucking,
      stopAudioWithDucking,
      sfxEnabled,
      ambientEnabled,
      activeAmbientCategory,
      toggleSfx,
      toggleAmbient,
      toggleMasterSound,
      setActiveAmbientCategory,
      playSfx,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
};
