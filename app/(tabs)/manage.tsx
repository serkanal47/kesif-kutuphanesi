import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileJson,
  PlusCircle,
  Search,
  Upload,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CardListItem } from '../../src/components/CardListItem';
import { CategoryIcon } from '../../src/components/CategoryIcon';
import { CategoryPickerModal } from '../../src/components/CategoryPickerModal';
import { CATEGORIES, getCategoryById } from '../../src/constants/categories';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { CategoryId } from '../../src/types';
import { hapticLight, hapticSelection } from '../../src/utils/haptics';
import { normalizeName } from '../../src/utils/text';

type ManageSubTab = 'learned' | 'discovery' | 'backup';

export default function ManageScreen() {
  const {
    knownCards,
    discoveryList,
    isSaving,
    moveCardToDiscovery,
    moveWordToLearned,
    completeDeleteWord,
    addBulkWordsToDiscovery,
    handleExportBackup,
    handlePickImportBackup,
  } = useApp();

  const [manageTab, setManageTab] = useState<ManageSubTab>('learned');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>(
    CATEGORIES[0].id,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterPicker, setShowFilterPicker] = useState(false);

  const [quickAddCategory, setQuickAddCategory] = useState<CategoryId>(
    CATEGORIES[0].id,
  );
  const [showQuickAddPicker, setShowQuickAddPicker] = useState(false);
  const [quickAddInput, setQuickAddInput] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const filteredLearned = useMemo(() => {
    const q = normalizeName(searchQuery);
    return knownCards
      .filter((c) => c.category === selectedCategory)
      .filter((c) => normalizeName(c.name).includes(q));
  }, [knownCards, selectedCategory, searchQuery]);

  const filteredDiscovery = useMemo(() => {
    const q = normalizeName(searchQuery);
    return discoveryList
      .filter((c) => c.categoryId === selectedCategory)
      .filter((c) => normalizeName(c.tr).includes(q));
  }, [discoveryList, selectedCategory, searchQuery]);

  const filterCatObj = getCategoryById(selectedCategory);
  const quickAddCatObj = getCategoryById(quickAddCategory);

  const handleQuickAdd = async () => {
    if (!quickAddInput.trim() || isQuickAdding) return;
    setIsQuickAdding(true);
    hapticLight();
    const ok = await addBulkWordsToDiscovery(quickAddInput, quickAddCategory);
    if (ok) setQuickAddInput('');
    setIsQuickAdding(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.maxWidthWrap}>
          <View style={styles.mainCard}>
            {/* Segmented Control */}
            <View style={styles.segmentedBar}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: manageTab === 'learned' }}
                onPress={() => {
                  hapticSelection();
                  setManageTab('learned');
                }}
                style={[
                  styles.segBtn,
                  manageTab === 'learned' && styles.segBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    manageTab === 'learned' && { color: COLORS.sky600 },
                  ]}
                  numberOfLines={1}
                >
                  Öğrenilmiş ({knownCards.length})
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: manageTab === 'discovery' }}
                onPress={() => {
                  hapticSelection();
                  setManageTab('discovery');
                }}
                style={[
                  styles.segBtn,
                  manageTab === 'discovery' && styles.segBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    manageTab === 'discovery' && { color: COLORS.indigo600 },
                  ]}
                  numberOfLines={1}
                >
                  Keşif ({discoveryList.length})
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: manageTab === 'backup' }}
                onPress={() => {
                  hapticSelection();
                  setManageTab('backup');
                }}
                style={[
                  styles.segBtn,
                  manageTab === 'backup' && styles.segBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.segText,
                    manageTab === 'backup' && { color: COLORS.teal600 },
                  ]}
                  numberOfLines={1}
                >
                  Yedekle
                </Text>
              </Pressable>
            </View>

            {/* Filter & Search */}
            {manageTab !== 'backup' && (
              <View style={styles.filterGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Kategori filtresi: ${filterCatObj.name}`}
                  onPress={() => {
                    hapticSelection();
                    setShowFilterPicker(true);
                  }}
                  style={styles.selectBtn}
                >
                  <View style={styles.selectLeft}>
                    <View
                      style={[
                        styles.selectDot,
                        { backgroundColor: filterCatObj.color },
                      ]}
                    >
                      <CategoryIcon
                        categoryId={filterCatObj.id}
                        size={14}
                        color="#FFFFFF"
                      />
                    </View>
                    <Text style={styles.selectText}>{filterCatObj.name}</Text>
                  </View>
                  <ChevronDown size={20} color={COLORS.textSubtle} />
                </Pressable>

                <View style={styles.searchWrap}>
                  <Search
                    size={19}
                    color={COLORS.textSubtle}
                    style={styles.searchIcon}
                  />
                  <TextInput
                    accessibilityLabel="Kelime Ara"
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Kelime ara..."
                    placeholderTextColor={COLORS.textSubtle}
                    style={styles.searchInput}
                    returnKeyType="search"
                  />
                </View>
              </View>
            )}

            {/* Backup & Restore Center */}
            {manageTab === 'backup' && (
              <View style={styles.backupBox}>
                <View style={styles.backupIconCircle}>
                  <FileJson size={44} color={COLORS.teal600} strokeWidth={2} />
                </View>

                <View style={styles.backupTitleBlock}>
                  <Text style={styles.backupTitle}>Veri Güvenliği Merkezi</Text>
                  <Text style={styles.backupSubtitle}>
                    Kişisel kelimelerinin kaybolmasını önlemek için yedek alabilir
                    veya eski yedeklerini yükleyerek ansiklopedini
                    zenginleştirebilirsin!
                  </Text>
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statColLeft}>
                    <Text style={[styles.statNumber, { color: COLORS.sky500 }]}>
                      {knownCards.length}
                    </Text>
                    <Text style={styles.statLabel}>HAFIZA</Text>
                  </View>
                  <View style={styles.statColRight}>
                    <Text style={[styles.statNumber, { color: COLORS.indigo500 }]}>
                      {discoveryList.length}
                    </Text>
                    <Text style={styles.statLabel}>KEŞİF</Text>
                  </View>
                </View>

                <View style={styles.backupActions}>
                  <Pressable
                    disabled={isSaving}
                    accessibilityRole="button"
                    onPress={handleExportBackup}
                    style={({ pressed }) => [
                      styles.exportBtn,
                      isSaving && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Download size={20} color="#FFFFFF" strokeWidth={2.3} />
                    <Text style={styles.exportBtnText}>YEDEK DOSYASI İNDİR</Text>
                  </Pressable>

                  <Pressable
                    disabled={isSaving}
                    accessibilityRole="button"
                    onPress={handlePickImportBackup}
                    style={({ pressed }) => [
                      styles.importBtn,
                      isSaving && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Upload size={20} color={COLORS.teal700} strokeWidth={2.3} />
                    <Text style={styles.importBtnText}>ESKİ YEDEĞİ YÜKLE</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Word Lists */}
            {manageTab === 'learned' && (
              <View>
                {filteredLearned.length === 0 ? (
                  <View style={styles.emptyListBox}>
                    <Text style={styles.emptyListText}>
                      Bu filtreye uygun kelime bulunamadı.
                    </Text>
                  </View>
                ) : (
                  filteredLearned.map((item) => (
                    <CardListItem
                      key={item.id}
                      title={item.name}
                      subtitle={`${item.name_en} • ${item.name_ku}`}
                      moveIcon={<Search size={18} color={COLORS.indigo600} />}
                      moveLabel="Keşfedilecekler'e Taşı"
                      onMove={() => moveCardToDiscovery(item)}
                      onDelete={() => completeDeleteWord(item)}
                      disabled={isSaving}
                    />
                  ))
                )}
              </View>
            )}

            {manageTab === 'discovery' && (
              <View>
                {filteredDiscovery.length === 0 ? (
                  <View style={styles.emptyListBox}>
                    <Text style={styles.emptyListText}>
                      Bu filtreye uygun kelime bulunamadı.
                    </Text>
                  </View>
                ) : (
                  filteredDiscovery.map((item) => (
                    <CardListItem
                      key={item.id || `${item.categoryId}_${item.tr}`}
                      title={item.tr}
                      subtitle={
                        item.en || item.ku
                          ? `${item.en || ''} ${item.en && item.ku ? '•' : ''} ${item.ku || ''}`.trim()
                          : item.categoryName
                      }
                      isCustomBadge={item.isCustom}
                      moveIcon={<CheckCircle2 size={18} color={COLORS.indigo600} />}
                      moveLabel="Öğrenilmişler'e Taşı"
                      onMove={() => moveWordToLearned(item)}
                      onDelete={() => completeDeleteWord(item)}
                      disabled={isSaving}
                    />
                  ))
                )}

                {/* Quick AI Bulk Add Box */}
                <View style={styles.quickAddCard}>
                  <View style={styles.quickAddHeader}>
                    <PlusCircle size={20} color={COLORS.indigo500} strokeWidth={2.3} />
                    <Text style={styles.quickAddTitle}>
                      Keşfedilecekler&apos;e Ekle
                    </Text>
                  </View>
                  <Text style={styles.quickAddHint}>
                    Sadece Türkçe ismini gir veya ne tür kelimeler istediğini tarif et
                    (Örn: &quot;Birkaç kuş ekle&quot;), gerisini yapay zeka halletsin!
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Eklenecek kategori: ${quickAddCatObj.name}`}
                    onPress={() => {
                      hapticSelection();
                      setShowQuickAddPicker(true);
                    }}
                    style={styles.selectBtn}
                  >
                    <View style={styles.selectLeft}>
                      <View
                        style={[
                          styles.selectDot,
                          { backgroundColor: quickAddCatObj.color },
                        ]}
                      >
                        <CategoryIcon
                          categoryId={quickAddCatObj.id}
                          size={14}
                          color="#FFFFFF"
                        />
                      </View>
                      <Text style={styles.selectText}>{quickAddCatObj.name}</Text>
                    </View>
                    <ChevronDown size={19} color={COLORS.textSubtle} />
                  </Pressable>

                  <View style={styles.quickAddInputRow}>
                    <TextInput
                      accessibilityLabel="Eklenecek kelime veya komut"
                      value={quickAddInput}
                      onChangeText={setQuickAddInput}
                      onSubmitEditing={handleQuickAdd}
                      placeholder='Örn: "Aslan" veya "5 meyve ekle"'
                      placeholderTextColor={COLORS.textSubtle}
                      style={styles.quickAddInput}
                      returnKeyType="send"
                    />
                    <Pressable
                      disabled={isQuickAdding || !quickAddInput.trim()}
                      accessibilityRole="button"
                      accessibilityLabel="Kelimeyi ekle"
                      onPress={handleQuickAdd}
                      style={({ pressed }) => [
                        styles.quickAddBtn,
                        (isQuickAdding || !quickAddInput.trim()) && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      {isQuickAdding ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.quickAddBtnText}>EKLE</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <CategoryPickerModal
        visible={showFilterPicker}
        title="Kategori Filtresi"
        selectedId={selectedCategory}
        onSelect={setSelectedCategory}
        onClose={() => setShowFilterPicker(false)}
      />

      <CategoryPickerModal
        visible={showQuickAddPicker}
        title="Eklenecek Kategori"
        selectedId={quickAddCategory}
        onSelect={setQuickAddCategory}
        onClose={() => setShowQuickAddPicker(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 38,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  mainCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 16,
    ...SHADOWS.sm,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 18,
    padding: 5,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 13,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: COLORS.surface,
    ...SHADOWS.sm,
  },
  segText: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textMuted,
  },
  filterGroup: {
    gap: 10,
  },
  selectBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectDot: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate700,
  },
  searchWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: 15,
    zIndex: 2,
  },
  searchInput: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingLeft: 44,
    paddingRight: 16,
    paddingVertical: 13,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  emptyListBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 22,
    padding: 28,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  emptyListText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  backupBox: {
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 20,
  },
  backupIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.teal50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupTitleBlock: {
    alignItems: 'center',
    gap: 8,
  },
  backupTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  backupSubtitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 20,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  statColLeft: {
    flex: 1,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  statColRight: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSubtle,
    letterSpacing: 1.1,
    marginTop: 4,
  },
  backupActions: {
    width: '100%',
    gap: 12,
  },
  exportBtn: {
    width: '100%',
    backgroundColor: COLORS.slate800,
    borderRadius: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...SHADOWS.md,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  importBtn: {
    width: '100%',
    backgroundColor: COLORS.teal50,
    borderWidth: 2,
    borderColor: COLORS.teal200,
    borderRadius: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  importBtnText: {
    color: COLORS.teal700,
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  quickAddCard: {
    marginTop: 18,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.indigo100,
    gap: 12,
    ...SHADOWS.sm,
  },
  quickAddHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickAddTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  quickAddHint: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
    lineHeight: 18,
  },
  quickAddInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickAddInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.slate700,
  },
  quickAddBtn: {
    backgroundColor: COLORS.indigo500,
    borderRadius: 16,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  disabled: {
    opacity: 0.48,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
