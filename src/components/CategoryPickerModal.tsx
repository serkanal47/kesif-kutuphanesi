import { Check, X } from 'lucide-react-native';
import React from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORIES } from '../constants/categories';
import { COLORS, SHADOWS } from '../constants/theme';
import { CategoryId } from '../types';
import { hapticSelection } from '../utils/haptics';
import { CategoryIcon } from './CategoryIcon';

interface CategoryPickerModalProps {
  visible: boolean;
  title?: string;
  selectedId: CategoryId;
  onSelect: (categoryId: CategoryId) => void;
  onClose: () => void;
}

export const CategoryPickerModal: React.FC<CategoryPickerModalProps> = ({
  visible,
  title = 'Kategori Seç',
  selectedId,
  onSelect,
  onClose,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.headerTitle}>{title}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={20} color={COLORS.textMuted} strokeWidth={2.5} />
            </Pressable>
          </View>

          <FlatList
            data={CATEGORIES}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const selected = item.id === selectedId;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    hapticSelection();
                    onSelect(item.id);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.itemRow,
                    selected && styles.itemRowSelected,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={[styles.iconBadge, { backgroundColor: item.color }]}>
                    <CategoryIcon categoryId={item.id} size={18} color="#FFFFFF" />
                  </View>
                  <Text
                    style={[
                      styles.itemName,
                      selected && styles.itemNameSelected,
                    ]}
                  >
                    {item.name}
                  </Text>
                  {selected && (
                    <Check size={20} color={COLORS.sky600} strokeWidth={2.8} />
                  )}
                </Pressable>
              );
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '76%',
    paddingTop: 10,
    ...SHADOWS.lg,
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 99,
    backgroundColor: COLORS.border,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
    gap: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
    gap: 12,
  },
  itemRowSelected: {
    backgroundColor: COLORS.sky50,
    borderColor: COLORS.sky400,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  itemNameSelected: {
    fontWeight: '900',
    color: COLORS.sky700,
  },
});
