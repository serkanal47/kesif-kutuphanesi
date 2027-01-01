import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import {
  CheckCircle2,
  Compass,
  Sparkles,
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
import { CategoryIcon } from '../../src/components/CategoryIcon';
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
    showToast,
    playAudio,
    ambientEnabled,
    setActiveAmbientCategory,
    playSfx,
  } = useApp();

  const [currentCategory, setCurrentCategory] = useState<Category>(CATEGORIES[0]);
  const [currentCard, setCurrentCard] = useState<NewDiscoveryCard | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  const activeRequestId = useRef(0);

  useFocusEffect(
    useCallback(() => {
      setActiveAmbientCategory(currentCategory.id);
    }, [currentCategory.id, setActiveAmbientCategory]),
  );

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
          playSfx('level_up');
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
            playSfx('wrong');
            showToast('Görsel üretilemedi, lütfen tekrar deneyin!');
            setIsLoading(false);
          }
        }
      }
    },
    [currentCategory, addedDiscovery, getForbiddenNames, showToast, playSfx],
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
    playSfx('card_next');
    showToast('Yeni bir kelimeye geçiyoruz! 🚀');
    generateCard(currentCategory);
  };

  const currentProgress = categoryProgresses[currentCategory.id] || {
    learned: 0,
    total: 0,
    percent: 0,
  };
  const remainingCount = Math.max(0, currentProgress.total - currentProgress.learned);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[`${currentCategory.color}22`, 'transparent']}
        style={styles.auraBackdrop}
        pointerEvents="none"
      />

      <View style={styles.maxWidthWrap}>
        <CategoryBar
          selectedCategoryId={currentCategory.id}
          progresses={categoryProgresses}
          disabled={isLoading || isSaving}
          showAmbientBadge={ambientEnabled}
          onSelect={(cat) => {
            setCurrentCategory(cat);
            setCurrentCard(null);
            setActiveAmbientCategory(cat.id);
          }}
        />

        <View style={styles.cardStage}>
          {isLoading ? (
            <View style={styles.loadingCard}>
              <View
                style={[
                  styles.loadingSpinnerWrap,
                  { backgroundColor: `${currentCategory.color}18` },
                ]}
              >
                <ActivityIndicator size="large" color={currentCategory.color} />
              </View>
              <Text style={styles.loadingText}>
                KEŞİF KARTI{'\n'}HAZIRLANIYOR...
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
                  <XCircle size={24} color={COLORS.textMuted} strokeWidth={2.2} />
                  <Text style={styles.skipBtnText}>GEÇ</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bu kartı ansiklopediye ekle"
                  disabled={isSaving}
                  onPress={handleKnownPress}
                  style={({ pressed }) => [
                    styles.saveBtnOuter,
                    isSaving && styles.disabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={[currentCategory.color, COLORS.indigo600]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.saveBtn}
                  >
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <CheckCircle2 size={24} color="#FFFFFF" strokeWidth={2.3} />
                    )}
                    <Text style={styles.saveBtnText}>
                      {isSaving ? 'KAYDEDİLİYOR' : 'HAFIZAYA AL'}
                    </Text>
                  </LinearGradient>
                </Pressable>
              </View>
            </ReversibleCard>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${currentCategory.name} kategorisinde yeni bir bilgi ara`}
              onPress={() => {
                hapticLight();
                playSfx('card_next');
                generateCard(currentCategory);
              }}
              style={({ pressed }) => [
                styles.emptyStartBtn,
                { borderColor: `${currentCategory.color}38` },
                pressed && styles.pressed,
              ]}
            >
              <LinearGradient
                colors={[`${currentCategory.color}16`, '#FFFFFF', '#FFFFFF']}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={styles.emptyStartInner}
              >
                <View
                  style={[
                    styles.emptyOrbRing,
                    { borderColor: `${currentCategory.color}28` },
                  ]}
                >
                  <LinearGradient
                    colors={[currentCategory.color, COLORS.indigo600]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyIconCircle}
                  >
                    <CategoryIcon
                      categoryId={currentCategory.id}
                      size={52}
                      color="#FFFFFF"
                    />
                  </LinearGradient>
                </View>

                <Text style={styles.emptyCategoryTitle}>
                  {currentCategory.name}
                </Text>

                <View
                  style={[
                    styles.remainingPill,
                    { backgroundColor: `${currentCategory.color}18` },
                  ]}
                >
                  <Sparkles size={13} color={currentCategory.color} strokeWidth={2.4} />
                  <Text
                    style={[
                      styles.remainingText,
                      { color: currentCategory.color },
                    ]}
                  >
                    {remainingCount > 0
                      ? `${remainingCount} kart keşfedilmeyi bekliyor`
                      : 'Tüm kartlar keşfedildi! 🎉'}
                  </Text>
                </View>

                <LinearGradient
                  colors={[currentCategory.color, COLORS.indigo600]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.ctaPill}
                >
                  <Compass size={19} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.ctaText}>YENİ KELİME KEŞFET</Text>
                </LinearGradient>
              </LinearGradient>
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
  auraBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  scrollContent: {
    paddingBottom: 34,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  cardStage: {
    paddingHorizontal: 16,
    paddingTop: 4,
    minHeight: 450,
  },
  loadingCard: {
    width: '100%',
    minHeight: 430,
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    ...SHADOWS.md,
  },
  loadingSpinnerWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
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
    minHeight: 410,
    borderRadius: 36,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    ...SHADOWS.md,
  },
  emptyStartInner: {
    flex: 1,
    minHeight: 406,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 14,
  },
  emptyOrbRing: {
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyIconCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  emptyCategoryTitle: {
    fontSize: 25,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  remainingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
  },
  remainingText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  ctaPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 26,
    paddingVertical: 15,
    borderRadius: 99,
    ...SHADOWS.md,
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  cardName: {
    fontSize: 31,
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
    borderTopWidth: 1.5,
    borderTopColor: COLORS.borderLight,
  },
  skipBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 20,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  skipBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textMuted,
    letterSpacing: 1,
  },
  saveBtnOuter: {
    flex: 1.35,
    borderRadius: 20,
    overflow: 'hidden',
    ...SHADOWS.md,
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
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
