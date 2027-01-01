import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  Info,
  Trash2,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CategoryBar } from '../../src/components/CategoryBar';
import { ConfirmModal } from '../../src/components/ConfirmModal';
import { DetailedCardInfo } from '../../src/components/DetailedCardInfo';
import { ReversibleCard } from '../../src/components/ReversibleCard';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { Category, DiscoveryCard } from '../../src/types';
import { hapticSelection } from '../../src/utils/haptics';

export default function MemoryScreen() {
  const {
    knownCards,
    categoryProgresses,
    completeDeleteWord,
    playAudio,
    isSaving,
    ambientEnabled,
    setActiveAmbientCategory,
    playSfx,
  } = useApp();

  const [memoryCategory, setMemoryCategory] = useState<Category | null>(null);
  const [memoryIndex, setMemoryIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [cardToDelete, setCardToDelete] = useState<DiscoveryCard | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (memoryCategory) {
        setActiveAmbientCategory(memoryCategory.id);
      }
    }, [memoryCategory, setActiveAmbientCategory]),
  );

  const sortedCards = useMemo(() => {
    if (!memoryCategory) return [];
    return knownCards
      .filter((c) => c.category === memoryCategory.id)
      .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  }, [memoryCategory, knownCards]);

  useEffect(() => {
    setMemoryIndex((prev) => Math.min(prev, Math.max(0, sortedCards.length - 1)));
  }, [sortedCards.length]);

  useEffect(() => {
    setIsCardFlipped(false);
  }, [memoryIndex, memoryCategory?.id]);

  const activeCard = sortedCards[memoryIndex];
  const auraColor = memoryCategory?.color || COLORS.blue500;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={[`${auraColor}1D`, 'transparent']}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 220,
        }}
        pointerEvents="none"
      />
      <View style={styles.maxWidthWrap}>
        <CategoryBar
          selectedCategoryId={memoryCategory?.id ?? null}
          progresses={categoryProgresses}
          disabled={isSaving}
          showAmbientBadge={ambientEnabled}
          onSelect={(cat) => {
            setMemoryCategory(cat);
            setMemoryIndex(0);
            setActiveAmbientCategory(cat.id);
          }}
        />

        <View style={styles.stage}>
          {!memoryCategory ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconNeutral}>
                <Database size={38} color={COLORS.blue500} strokeWidth={2} />
              </View>
              <Text style={styles.emptyText}>
                Öğrendiğin kelimeleri tekrar etmek için yukarıdan bir kategori seç.
              </Text>
            </View>
          ) : sortedCards.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIconAmber}>
                <Info size={38} color={COLORS.amber400} strokeWidth={2} />
              </View>
              <Text style={styles.emptyText}>
                Bu kategoride henüz öğrendiğin bir kelime yok. Hemen keşfe çık!
              </Text>
            </View>
          ) : activeCard ? (
            <View style={styles.cardWrap}>
              <ReversibleCard
                card={activeCard}
                isFlipped={isCardFlipped}
                setIsFlipped={setIsCardFlipped}
                extraTopRight={
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${activeCard.name} kartını sil`}
                    onPress={() => {
                      playSfx('tap');
                      setCardToDelete(activeCard);
                    }}
                    style={({ pressed }) => [
                      styles.deleteTopBtn,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Trash2 size={18} color={COLORS.red500} strokeWidth={2.3} />
                    <Text style={styles.deleteTopText} numberOfLines={1}>
                      {activeCard.name} SİL
                    </Text>
                  </Pressable>
                }
              >
                <Text style={styles.cardName}>{activeCard.name}</Text>
                <View style={styles.descBox}>
                  <Text style={styles.descText}>
                    &quot;{activeCard.description}&quot;
                  </Text>
                </View>
                <DetailedCardInfo card={activeCard} onPlayAudio={playAudio} />
              </ReversibleCard>

              <View style={styles.pagerBar}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Önceki Kart"
                  disabled={memoryIndex === 0}
                  onPress={() => {
                    hapticSelection();
                    playSfx('card_next');
                    setMemoryIndex((prev) => Math.max(0, prev - 1));
                  }}
                  style={({ pressed }) => [
                    styles.pagerBtn,
                    memoryIndex === 0 && styles.pagerDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <ChevronLeft size={26} color={COLORS.textSecondary} strokeWidth={2.5} />
                </Pressable>

                <View style={{ alignItems: 'center', gap: 5 }}>
                  <Text style={styles.pagerCounter}>
                    {memoryIndex + 1} / {sortedCards.length}
                  </Text>
                  <View
                    style={{
                      width: 84,
                      height: 5,
                      borderRadius: 99,
                      backgroundColor: COLORS.surfaceSubtle,
                      overflow: 'hidden',
                    }}
                  >
                    <View
                      style={{
                        width: `${((memoryIndex + 1) / Math.max(1, sortedCards.length)) * 100}%`,
                        height: '100%',
                        borderRadius: 99,
                        backgroundColor: auraColor,
                      }}
                    />
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sonraki Kart"
                  disabled={memoryIndex === sortedCards.length - 1}
                  onPress={() => {
                    hapticSelection();
                    playSfx('card_next');
                    setMemoryIndex((prev) =>
                      Math.min(sortedCards.length - 1, prev + 1),
                    );
                  }}
                  style={({ pressed }) => [
                    styles.pagerBtn,
                    memoryIndex === sortedCards.length - 1 && styles.pagerDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  <ChevronRight size={26} color={COLORS.textSecondary} strokeWidth={2.5} />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <ConfirmModal
        visible={Boolean(cardToDelete)}
        title="Kartı Sil"
        description={`"${cardToDelete?.name || ''}" kelimesini hafızandan tamamen silmek istiyor musun?`}
        confirmLabel="Evet, Sil"
        cancelLabel="Vazgeç"
        tone="danger"
        onConfirm={() => {
          if (cardToDelete) completeDeleteWord(cardToDelete);
          setCardToDelete(null);
        }}
        onCancel={() => setCardToDelete(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 34,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  stage: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 36,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 18,
    ...SHADOWS.sm,
  },
  emptyIconNeutral: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconAmber: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.amber50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  cardWrap: {
    gap: 16,
  },
  deleteTopBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    zIndex: 30,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 190,
    ...SHADOWS.md,
  },
  deleteTopText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.red500,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  cardName: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 12,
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
  pagerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    padding: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  pagerBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerDisabled: {
    opacity: 0.3,
  },
  pagerCounter: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textSubtle,
    letterSpacing: 1.4,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});
