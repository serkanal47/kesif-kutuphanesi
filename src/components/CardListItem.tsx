import { Trash2 } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { hapticLight } from '../utils/haptics';

interface CardListItemProps {
  title: string;
  subtitle: string;
  isCustomBadge?: boolean;
  moveIcon: React.ReactNode;
  moveLabel: string;
  onMove: () => void;
  onDelete: () => void;
  disabled?: boolean;
}

export const CardListItem: React.FC<CardListItemProps> = React.memo(
  ({
    title,
    subtitle,
    isCustomBadge,
    moveIcon,
    moveLabel,
    onMove,
    onDelete,
    disabled,
  }) => {
    return (
      <View style={styles.row} accessibilityLabel={`${title} kartı`}>
        <View style={styles.left}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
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
              onMove();
            }}
            style={({ pressed }) => [
              styles.moveBtn,
              disabled && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            {moveIcon}
          </Pressable>

          <Pressable
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`${title} Tamamen Sil`}
            onPress={() => {
              hapticLight();
              onDelete();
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
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    ...SHADOWS.sm,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.textSubtle,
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
    fontWeight: '900',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '700',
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
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: COLORS.indigo50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: 44,
    height: 44,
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
