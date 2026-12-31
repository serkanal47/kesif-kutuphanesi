import { Medal } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CATEGORIES } from '../constants/categories';
import { COLORS, SHADOWS } from '../constants/theme';
import { Category, CategoryId, CategoryProgress } from '../types';
import { hapticSelection } from '../utils/haptics';
import { CategoryIcon } from './CategoryIcon';

interface CategoryBarProps {
  selectedCategoryId: CategoryId | null;
  progresses: Record<CategoryId, CategoryProgress>;
  disabled?: boolean;
  onSelect: (category: Category) => void;
}

export const CategoryBar: React.FC<CategoryBarProps> = React.memo(
  ({ selectedCategoryId, progresses, disabled, onSelect }) => {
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
                onSelect(cat);
              }}
              style={({ pressed }) => [
                styles.card,
                isActive ? styles.cardActive : styles.cardInactive,
                disabled && styles.cardDisabled,
                pressed && styles.cardPressed,
              ]}
            >
              {isCompleted && (
                <View style={styles.medalBadge} accessibilityLabel="Kategori Tamamlandı">
                  <Medal size={14} color="#FFFFFF" strokeWidth={2.5} />
                </View>
              )}

              <View style={[styles.iconBox, { backgroundColor: cat.color }]}>
                <CategoryIcon categoryId={cat.id} size={22} color="#FFFFFF" />
              </View>

              <Text style={styles.catName} numberOfLines={2}>
                {cat.name}
              </Text>

              <View style={styles.progressWrap}>
                <View style={styles.countRow}>
                  <Text style={styles.countText}>{progress.learned}</Text>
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
    gap: 12,
  },
  card: {
    width: 118,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 12,
    alignItems: 'center',
    borderWidth: 3,
    position: 'relative',
  },
  cardActive: {
    borderColor: COLORS.sky400,
    ...SHADOWS.md,
    transform: [{ scale: 1.03 }],
  },
  cardInactive: {
    borderColor: 'transparent',
    opacity: 0.88,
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
    top: -8,
    right: -8,
    backgroundColor: COLORS.amber400,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...SHADOWS.sm,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  catName: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.slate700,
    textAlign: 'center',
    textTransform: 'uppercase',
    minHeight: 26,
    marginBottom: 6,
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
    fontWeight: '800',
    color: COLORS.textSubtle,
  },
  progressTrack: {
    height: 7,
    width: '100%',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
});
