import { Medal, Music } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../constants/categories';
import { COLORS, SHADOWS } from '../constants/theme';
import { playSfx } from '../services/soundService';
import { Category, CategoryId, CategoryProgress } from '../types';
import { hapticSelection } from '../utils/haptics';
import { CategoryIcon } from './CategoryIcon';

interface CategoryBarProps {
  selectedCategoryId: CategoryId | null;
  progresses: Record<CategoryId, CategoryProgress>;
  disabled?: boolean;
  showAmbientBadge?: boolean;
  onSelect: (category: Category) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = React.memo(
  ({ selectedCategoryId, progresses, disabled, showAmbientBadge, onSelect }) => {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
        accessibilityLabel="Kategoriler"
      >
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategoryId === cat.id;
          const progress = progresses[cat.id] || { learned: 0, total: 1, percent: 0 };
          const isCompleted = progress.percent >= 100 && progress.total > 0;

          return (
            <Pressable
              key={cat.id}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive, disabled: Boolean(disabled) }}
              accessibilityLabel={`${cat.name} kategorisi, ${progress.total} kelimeden ${progress.learned} tanesi öğrenildi`}
              onPress={() => {
                hapticSelection();
                playSfx('category_select');
                onSelect(cat);
              }}
              style={({ pressed }) => [
                styles.card,
                isActive
                  ? [
                      styles.cardActive,
                      {
                        borderColor: cat.color,
                        backgroundColor: '#FFFFFF',
                      },
                    ]
                  : styles.cardInactive,
                disabled && styles.cardDisabled,
                pressed && styles.cardPressed,
              ]}
            >
              {isCompleted && (
                <View style={styles.medalBadge} accessibilityLabel="Kategori Tamamlandı">
                  <Medal size={13} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              )}

              {isActive && showAmbientBadge && !isCompleted && (
                <View
                  style={[styles.ambientDot, { backgroundColor: cat.color }]}
                  accessibilityLabel="Kategori ambiyans sesi açık"
                >
                  <Music size={10} color="#FFFFFF" strokeWidth={2.8} />
                </View>
              )}

              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: cat.color,
                    shadowColor: cat.color,
                  },
                  isActive && styles.iconBoxActive,
                ]}
              >
                <CategoryIcon categoryId={cat.id} size={22} color="#FFFFFF" />
              </View>

              <Text
                style={[
                  styles.catName,
                  isActive && { color: COLORS.textPrimary },
                ]}
                numberOfLines={2}
              >
                {cat.name}
              </Text>

              <View style={styles.progressWrap}>
                <View style={styles.countRow}>
                  <Text
                    style={[
                      styles.countText,
                      isActive && { color: cat.color },
                    ]}
                  >
                    {progress.learned}
                  </Text>
                  <Text style={styles.countText}>{progress.total}</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(100, Math.max(0, progress.percent))}%`,
                        backgroundColor: cat.color,
                      },
                    ]}
                  />
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 11,
  },
  card: {
    width: 114,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 11,
    alignItems: 'center',
    borderWidth: 2.5,
    position: 'relative',
  },
  cardActive: {
    ...SHADOWS.md,
    transform: [{ scale: 1.04 }],
  },
  cardInactive: {
    borderColor: 'rgba(226, 232, 240, 0.85)',
    opacity: 0.9,
    ...SHADOWS.sm,
  },
  cardDisabled: {
    opacity: 0.45,
  },
  cardPressed: {
    transform: [{ scale: 0.96 }],
  },
  medalBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    backgroundColor: COLORS.amber400,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...SHADOWS.sm,
  },
  ambientDot: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  iconBoxActive: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 4,
  },
  catName: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textSecondary,
    textAlign: 'center',
    textTransform: 'uppercase',
    minHeight: 26,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  progressWrap: {
    width: '100%',
  },
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginBottom: 4,
  },
  countText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textSubtle,
  },
  progressTrack: {
    height: 6,
    width: '100%',
    borderRadius: 99,
    backgroundColor: COLORS.surfaceSubtle,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
});
