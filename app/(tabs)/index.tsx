import {
  CheckCircle2,
  Microscope,
  ShieldCheck,
  XCircle,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CategoryBar } from '../../src/components/CategoryBar';
import { DetailedCardInfo } from '../../src/components/DetailedCardInfo';
import { ReversibleCard } from '../../src/components/ReversibleCard';
import { BASE_WORDS } from '../../src/constants/baseWords';
import { CATEGORIES } from '../../src/constants/categories';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { generateDiscoveryCard } from '../../src/services/geminiService';
import { Category, NewDiscoveryCard } from '../../src/types';
import { hapticLight, hapticSelection } from '../../src/utils/haptics';
import { normalizeName } from '../../src/utils/text';

export default function DiscoveryScreen() {
  const {
    addedDiscovery,
    categoryProgresses,
    getForbiddenNames,
    saveCardToKnown,
    isSaving,
    isAiReady,
    requestParentalGate,
    showToast,
    playAudio,
  } = useApp();

  const [currentCategory, setCurrentCategory] = useState<Category>(CATEGORIES[0]);
  const [currentCard, setCurrentCard] = useState<NewDiscoveryCard | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  const activeRequestId = useRef(0);

  useEffect(() => {
    setIsCardFlipped(false);
  }, [currentCard]);

  const generateCard = useCallback(
    async (targetCategory: Category = currentCategory, autoRetryDepth = 0) => {
      const reqId = ++activeRequestId.current;
      setIsLoading(true);
      setCurrentCard(null);

      const defaultItems = BASE_WORDS[targetCategory.id] || [];
      const customItems = addedDiscovery
        .filter((c) => c.category === targetCategory.id)
        .map((c) => ({ tr: c.tr, en: c.en, ku: c.ku }));
      const allCategoryItems = [...defaultItems, ...customItems];

      const forbiddenNames = getForbiddenNames();
      const availableItems = allCategoryItems.filter(
        (item) => !forbiddenNames.includes(normalizeName(item.tr)),
      );

      if (availableItems.length === 0) {
        if (reqId === activeRequestId.current) {
          showToast('Tebrikler! Bu kategorideki tüm harika kelimeleri keşfettin!');
          setIsLoading(false);
        }
        return;
      }

      const selectedSeed =
        availableItems[Math.floor(Math.random() * availableItems.length)];

      try {
        const card = await generateDiscoveryCard(selectedSeed, targetCategory);
        if (reqId === activeRequestId.current) {
          setCurrentCard(card);
          setIsLoading(false);
        }
      } catch {
        if (reqId === activeRequestId.current) {
          if (autoRetryDepth < 2) {
            generateCard(targetCategory, autoRetryDepth + 1);
          } else {
            showToast('Görsel üretilemedi, lütfen tekrar deneyin!');
            setIsLoading(false);
          }
        }
      }
    },
    [currentCategory, addedDiscovery, getForbiddenNames, showToast],
  );

  const handleKnownPress = async () => {
    if (!currentCard || isSaving) return;
    const cardToSave = currentCard;
    setCurrentCard(null);
    const saved = await saveCardToKnown(cardToSave);
    if (saved) {
      generateCard(currentCategory);
    }
  };

  const handleUnknownPress = () => {
    if (isLoading || isSaving) return;
    hapticSelection();
    showToast('Yeni bir kelimeye geçiyoruz! 🚀');
    generateCard(currentCategory);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.maxWidthWrap}>
        <CategoryBar
          selectedCategoryId={currentCategory.id}
          progresses={categoryProgresses}
          disabled={isLoading || isSaving}
          onSelect={(cat) => {
            setCurrentCategory(cat);
            setCurrentCard(null);
          }}
        />

        {!isAiReady && (
          <Pressable
            accessibilityRole="button"
            onPress={() => requestParentalGate('settings')}
            style={styles.aiHintBanner}
          >
            <ShieldCheck size={18} color={COLORS.indigo600} strokeWidth={2.3} />
            <Text style={styles.aiHintText}>
              Canlı yapay zeka görselleri ve çeviriler için Ebeveyn Ayarları&apos;ndan API
              anahtarı ekleyin. (Çevrimdışı keşif aktif)
            </Text>
          </Pressable>
        )}

        <View style={styles.cardStage}>
          {isLoading ? (
            <View style={styles.loadingCard}>
              <View style={styles.loadingSpinnerWrap}>
                <ActivityIndicator size="large" color={COLORS.sky500} />
              </View>
              <Text style={styles.loadingText}>
                YAPAY ZEKA YENİ KELİMEYİ{'\n'}ARAŞTIRIYOR...
              </Text>
            </View>
          ) : currentCard ? (
            <ReversibleCard
              card={currentCard}
              isFlipped={isCardFlipped}
              setIsFlipped={setIsCardFlipped}
            >
              <Text style={styles.cardName}>{currentCard.name}</Text>
              <View style={styles.descBox}>
                <Text style={styles.descText}>&quot;{currentCard.description}&quot;</Text>
              </View>

              <DetailedCardInfo card={currentCard} onPlayAudio={playAudio} />

              <View style={styles.actionGrid}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bu kartı atla"
                  disabled={isSaving}
                  onPress={handleUnknownPress}
                  style={({ pressed }) => [
                    styles.skipBtn,
                    isSaving && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <XCircle size={26} color={COLORS.textMuted} strokeWidth={2.2} />
                  <Text style={styles.skipBtnText}>GEÇ</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bu kartı ansiklopediye ekle"
                  disabled={isSaving}
                  onPress={handleKnownPress}
                  style={({ pressed }) => [
                    styles.saveBtn,
                    isSaving && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <CheckCircle2 size={26} color="#FFFFFF" strokeWidth={2.2} />
                  )}
                  <Text style={styles.saveBtnText}>
                    {isSaving ? 'KAYDEDİLİYOR' : 'HAFIZAYA AL'}
                  </Text>
                </Pressable>
              </View>
            </ReversibleCard>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${currentCategory.name} kategorisinde yeni bir bilgi ara`}
              onPress={() => {
                hapticLight();
                generateCard(currentCategory);
              }}
              style={({ pressed }) => [
                styles.emptyStartBtn,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.emptyIconCircle}>
                <Microscope size={64} color={COLORS.sky500} strokeWidth={1.8} />
              </View>
              <Text style={styles.emptyTitle}>YENİ KELİME ARA</Text>
              <Text style={styles.emptyCategoryHint}>{currentCategory.name}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  aiHintBanner: {
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: COLORS.indigo50,
    borderWidth: 1.5,
    borderColor: COLORS.indigo200,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  aiHintText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.indigo700,
    lineHeight: 17,
  },
  cardStage: {
    paddingHorizontal: 16,
    paddingTop: 4,
    minHeight: 460,
  },
  loadingCard: {
    width: '100%',
    minHeight: 440,
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    ...SHADOWS.sm,
  },
  loadingSpinnerWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.sky50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    ...SHADOWS.sm,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '900',
    color: COLORS.textSecondary,
    textAlign: 'center',
    letterSpacing: 1.1,
    lineHeight: 22,
  },
  emptyStartBtn: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 38,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    ...SHADOWS.sm,
  },
  emptyIconCircle: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: COLORS.sky50,
    borderWidth: 2,
    borderColor: COLORS.sky100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  emptyCategoryHint: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSubtle,
    marginTop: 6,
  },
  cardName: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 12,
    letterSpacing: -0.5,
  },
  descBox: {
    backgroundColor: COLORS.surfaceMuted,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 16,
  },
  descText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textMuted,
    lineHeight: 22,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 2,
    borderTopColor: COLORS.borderLight,
  },
  skipBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  skipBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: COLORS.sky500,
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...SHADOWS.md,
  },
  saveBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
