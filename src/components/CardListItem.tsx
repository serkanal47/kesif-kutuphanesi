import { CheckCircle2, Search, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import { playSfx } from '../services/soundService';
import { hapticLight } from '../utils/haptics';

export const CARD_LIST_ITEM_HEIGHT = 76;

interface CardListItemProps {
  id: string;
  title: string;
  subtitle: string;
  accentColor?: string;
  isCustomBadge?: boolean;
  moveKind: 'toDiscovery' | 'toLearned';
  onMoveById: (id: string) => void;
  onDeleteById: (id: string) => void;
  disabled?: boolean;
}

export const CardListItem: React.FC<CardListItemProps> = React.memo(
  ({
    id,
    title,
    subtitle,
    accentColor = COLORS.indigo500,
    isCustomBadge,
    moveKind,
    onMoveById,
    onDeleteById,
    disabled,
  }) => {
    const moveLabel =
      moveKind === 'toDiscovery'
        ? "Keşfedilecekler'e Taşı"
        : "Öğrenilmişler'e Taşı";

    return (
      <View style={styles.row} accessibilityLabel={`${title} kartı`}>
        <View style={styles.left}>
          <View
            style={[
              styles.avatar,
              {
                backgroundColor: `${accentColor}16`,
                borderColor: `${accentColor}30`,
              },
            ]}
          >
            <Text style={[styles.avatarText, { color: accentColor }]}>
              {title ? title.charAt(0).toLocaleUpperCase('tr-TR') : '?'}
            </Text>
          </View>
          <View style={styles.textWrap}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {isCustomBadge && (
                <View style={styles.customBadge}>
                  <Text style={styles.customBadgeText}>ÖZEL</Text>
                </View>
              )}
            </View>
            {Boolean(subtitle) && (
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${title} ${moveLabel}`}
            onPress={() => {
              hapticLight();
              playSfx('tap');
              onMoveById(id);
            }}
            style={({ pressed }) => [
              styles.moveBtn,
              moveKind === 'toLearned' && styles.moveBtnLearned,
              disabled && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {moveKind === 'toDiscovery' ? (
              <Search size={18} color={COLORS.indigo600} strokeWidth={2.3} />
            ) : (
              <CheckCircle2 size={18} color={COLORS.teal600} strokeWidth={2.3} />
            )}
          </Pressable>

          <Pressable
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${title} Tamamen Sil`}
            onPress={() => {
              hapticLight();
              playSfx('tap');
              onDeleteById(id);
            }}
            style={({ pressed }) => [
              styles.deleteBtn,
              disabled && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <Trash2 size={18} color={COLORS.red500} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  row: {
    height: CARD_LIST_ITEM_HEIGHT - 10,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '900',
  },
  textWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSubtle,
    marginTop: 2,
  },
  customBadge: {
    backgroundColor: COLORS.indigo100,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 7,
  },
  customBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.indigo700,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  moveBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moveBtnLearned: {
    backgroundColor: COLORS.teal50,
  },
  deleteBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: COLORS.red50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.94 }],
  },
});
