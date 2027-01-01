import { useFocusEffect } from 'expo-router';
import {
  ChevronDown,
  Download,
  FileJson,
  PlusCircle,
  Search,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  ListRenderItemInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CARD_LIST_ITEM_HEIGHT, CardListItem } from '../../src/components/CardListItem';
import { CategoryIcon } from '../../src/components/CategoryIcon';
import { CategoryPickerModal } from '../../src/components/CategoryPickerModal';
import { CATEGORIES, getCategoryById } from '../../src/constants/categories';
import { COLORS, LAYOUT, SHADOWS } from '../../src/constants/theme';
import { useApp } from '../../src/context/AppContext';
import { playSfx } from '../../src/services/soundService';
import { CategoryId, DiscoveryCard, DiscoveryListItem } from '../../src/types';
import { hapticLight, hapticSelection } from '../../src/utils/haptics';
import { normalizeName } from '../../src/utils/text';

type ManageSubTab = 'learned' | 'discovery' | 'backup';

interface FlatManageRow {
  id: string;
  title: string;
  subtitle: string;
  isCustom?: boolean;
  learnedCard?: DiscoveryCard;
  discoveryItem?: DiscoveryListItem;
}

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
    setActiveAmbientCategory,
  } = useApp();

  useFocusEffect(
    useCallback(() => {
      setActiveAmbientCategory(null);
    }, [setActiveAmbientCategory]),
  );

  const [manageTab, setManageTab] = useState<ManageSubTab>('learned');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>(
    CATEGORIES[0].id,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [showFilterPicker, setShowFilterPicker] = useState(false);

  const [quickAddCategory, setQuickAddCategory] = useState<CategoryId>(
    CATEGORIES[0].id,
  );
  const [showQuickAddPicker, setShowQuickAddPicker] = useState(false);
  const [quickAddInput, setQuickAddInput] = useState('');
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const filterCatObj = getCategoryById(selectedCategory);
  const quickAddCatObj = getCategoryById(quickAddCategory);

  const listRows = useMemo<FlatManageRow[]>(() => {
    if (manageTab === 'backup') return [];
    const q = normalizeName(deferredSearch);

    if (manageTab === 'learned') {
      const out: FlatManageRow[] = [];
      for (let i = 0; i < knownCards.length; i++) {
        const c = knownCards[i];
        if (c.category !== selectedCategory) continue;
        if (q && !normalizeName(c.name).includes(q)) continue;
        out.push({
          id: c.id,
          title: c.name,
          subtitle: `${c.name_en} • ${c.name_ku}`,
          learnedCard: c,
        });
      }
      return out;
    }

    const out: FlatManageRow[] = [];
    for (let i = 0; i < discoveryList.length; i++) {
      const c = discoveryList[i];
      if (c.categoryId !== selectedCategory) continue;
      if (q && !normalizeName(c.tr).includes(q)) continue;
      const rowId = c.id || `${c.categoryId}_${c.tr}`;
      const sub =
        c.en || c.ku
          ? `${c.en || ''} ${c.en && c.ku ? '•' : ''} ${c.ku || ''}`.trim()
          : c.categoryName;
      out.push({
        id: rowId,
        title: c.tr,
        subtitle: sub,
        isCustom: c.isCustom,
        discoveryItem: c,
      });
    }
    return out;
  }, [manageTab, knownCards, discoveryList, selectedCategory, deferredSearch]);

  // Keep O(1) lookup map in a ref so row callbacks stay referentially stable for React.memo!
  const rowLookupRef = useRef<Map<string, FlatManageRow>>(new Map());
  rowLookupRef.current = useMemo(() => {
    const map = new Map<string, FlatManageRow>();
    for (let i = 0; i < listRows.length; i++) {
      map.set(listRows[i].id, listRows[i]);
    }
    return map;
  }, [listRows]);

  const handleMoveById = useCallback(
    (id: string) => {
      const row = rowLookupRef.current.get(id);
      if (!row) return;
      if (row.learnedCard) {
        moveCardToDiscovery(row.learnedCard);
      } else if (row.discoveryItem) {
        moveWordToLearned(row.discoveryItem);
      }
    },
    [moveCardToDiscovery, moveWordToLearned],
  );

  const handleDeleteById = useCallback(
    (id: string) => {
      const row = rowLookupRef.current.get(id);
      if (!row) return;
      if (row.learnedCard) {
        completeDeleteWord(row.learnedCard);
      } else if (row.discoveryItem) {
        completeDeleteWord(row.discoveryItem);
      }
    },
    [completeDeleteWord],
  );

  const handleQuickAdd = useCallback(async () => {
    if (!quickAddInput.trim() || isQuickAdding) return;
    setIsQuickAdding(true);
    hapticLight();
    playSfx('tap');
    const ok = await addBulkWordsToDiscovery(quickAddInput, quickAddCategory);
    if (ok) setQuickAddInput('');
    setIsQuickAdding(false);
  }, [quickAddInput, isQuickAdding, addBulkWordsToDiscovery, quickAddCategory]);

  const moveKind = manageTab === 'learned' ? 'toDiscovery' : 'toLearned';

  const renderRow = useCallback(
    ({ item }: ListRenderItemInfo<FlatManageRow>) => (
      <CardListItem
        id={item.id}
        title={item.title}
        subtitle={item.subtitle}
        accentColor={filterCatObj.color}
        isCustomBadge={item.isCustom}
        moveKind={moveKind}
        onMoveById={handleMoveById}
        onDeleteById={handleDeleteById}
        disabled={isSaving}
      />
    ),
    [filterCatObj.color, moveKind, handleMoveById, handleDeleteById, isSaving],
  );

  const keyExtractor = useCallback((item: FlatManageRow) => item.id, []);

  const getItemLayout = useCallback(
    (_: ArrayLike<FlatManageRow> | null | undefined, index: number) => ({
      length: CARD_LIST_ITEM_HEIGHT,
      offset: CARD_LIST_ITEM_HEIGHT * index,
      index,
    }),
    [],
  );

  const renderSegmentedBar = () => (
    <View style={styles.segmentedBar}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: manageTab === 'learned' }}
        onPress={() => {
          hapticSelection();
          playSfx('tap');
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
          playSfx('tap');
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
          playSfx('tap');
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
  );

  const renderControlsHeader = () => (
    <View style={styles.controlsCard}>
      {renderSegmentedBar()}

      <View style={styles.filterGroup}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kategori filtresi: ${filterCatObj.name}`}
          onPress={() => {
            hapticSelection();
            playSfx('tap');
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
          <View style={styles.selectRight}>
            <View
              style={[
                styles.countPill,
                { backgroundColor: `${filterCatObj.color}18` },
              ]}
            >
              <Text style={[styles.countPillText, { color: filterCatObj.color }]}>
                {listRows.length}
              </Text>
            </View>
            <ChevronDown size={19} color={COLORS.textSubtle} />
          </View>
        </Pressable>

        <View style={styles.searchWrap}>
          <Search
            size={18}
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
          {searchQuery.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Aramayı temizle"
              onPress={() => {
                hapticSelection();
                setSearchQuery('');
              }}
              style={styles.clearBtn}
            >
              <X size={15} color={COLORS.textMuted} strokeWidth={2.5} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );

  const renderDiscoveryFooter = () => {
    if (manageTab !== 'discovery') return null;
    return (
      <View style={styles.quickAddCard}>
        <View style={styles.quickAddHeader}>
          <PlusCircle size={20} color={COLORS.indigo500} strokeWidth={2.3} />
          <Text style={styles.quickAddTitle}>Keşfedilecekler&apos;e Ekle</Text>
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
            playSfx('tap');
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
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.screen}>
        {manageTab === 'backup' ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.maxWidthWrap}>
              <View style={styles.controlsCard}>
                {renderSegmentedBar()}

                <View style={styles.backupBox}>
                  <View style={styles.backupIconCircle}>
                    <FileJson size={42} color={COLORS.teal600} strokeWidth={2} />
                  </View>

                  <View style={styles.backupTitleBlock}>
                    <Text style={styles.backupTitle}>Veri Güvenliği Merkezi</Text>
                    <Text style={styles.backupSubtitle}>
                      Kişisel kelimelerinin kaybolmasını önlemek için yedek
                      alabilir veya eski yedeklerini yükleyerek ansiklopedini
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
                      <Text
                        style={[styles.statNumber, { color: COLORS.indigo500 }]}
                      >
                        {discoveryList.length}
                      </Text>
                      <Text style={styles.statLabel}>KEŞİF</Text>
                    </View>
                  </View>

                  <View style={styles.backupActions}>
                    <Pressable
                      disabled={isSaving}
                      accessibilityRole="button"
                      onPress={() => {
                        playSfx('tap');
                        handleExportBackup();
                      }}
                      style={({ pressed }) => [
                        styles.exportBtn,
                        isSaving && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Download size={20} color="#FFFFFF" strokeWidth={2.3} />
                      <Text style={styles.exportBtnText}>
                        YEDEK DOSYASI İNDİR
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={isSaving}
                      accessibilityRole="button"
                      onPress={() => {
                        playSfx('tap');
                        handlePickImportBackup();
                      }}
                      style={({ pressed }) => [
                        styles.importBtn,
                        isSaving && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Upload size={20} color={COLORS.teal700} strokeWidth={2.3} />
                      <Text style={styles.importBtnText}>
                        ESKİ YEDEĞİ YÜKLE
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </ScrollView>
        ) : (
          <View style={styles.listOuterWrap}>
            {renderControlsHeader()}
            <FlatList
              data={listRows}
              renderItem={renderRow}
              keyExtractor={keyExtractor}
              getItemLayout={getItemLayout}
              initialNumToRender={12}
              maxToRenderPerBatch={10}
              updateCellsBatchingPeriod={30}
              windowSize={5}
              removeClippedSubviews={Platform.OS !== 'web'}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.flatListContent}
              ListEmptyComponent={
                <View style={styles.emptyListBox}>
                  <Text style={styles.emptyListText}>
                    Bu filtreye uygun kelime bulunamadı.
                  </Text>
                </View>
              }
              ListFooterComponent={renderDiscoveryFooter}
            />
          </View>
        )}
      </View>

      <CategoryPickerModal
        visible={showFilterPicker}
        title="Kategori Filtresi"
        selectedId={selectedCategory}
        onSelect={(id) => {
          playSfx('category_select');
          setSelectedCategory(id);
        }}
        onClose={() => setShowFilterPicker(false)}
      />

      <CategoryPickerModal
        visible={showQuickAddPicker}
        title="Eklenecek Kategori"
        selectedId={quickAddCategory}
        onSelect={(id) => {
          playSfx('tap');
          setQuickAddCategory(id);
        }}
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
  listOuterWrap: {
    flex: 1,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  controlsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
    marginBottom: 12,
    ...SHADOWS.sm,
  },
  flatListContent: {
    paddingBottom: 36,
  },
  segmentedBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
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
    gap: 9,
  },
  selectBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '900',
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
    color: COLORS.textPrimary,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyListBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    paddingVertical: 36,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyListText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSubtle,
    textAlign: 'center',
  },
  quickAddCard: {
    marginTop: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 16,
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
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.indigo900,
  },
  quickAddHint: {
    fontSize: 12.5,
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
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  quickAddBtn: {
    backgroundColor: COLORS.indigo600,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 74,
  },
  quickAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  backupBox: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 18,
  },
  backupIconCircle: {
    width: 86,
    height: 86,
    borderRadius: 28,
    backgroundColor: COLORS.teal50,
    borderWidth: 2,
    borderColor: COLORS.teal100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backupTitleBlock: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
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
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  statColLeft: {
    flex: 1,
    backgroundColor: COLORS.sky50,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.sky100,
  },
  statColRight: {
    flex: 1,
    backgroundColor: COLORS.indigo50,
    borderRadius: 20,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.indigo100,
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textSubtle,
    letterSpacing: 1,
    marginTop: 2,
  },
  backupActions: {
    width: '100%',
    gap: 10,
  },
  exportBtn: {
    backgroundColor: COLORS.teal600,
    paddingVertical: 15,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    ...SHADOWS.sm,
  },
  exportBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  importBtn: {
    backgroundColor: COLORS.teal50,
    borderWidth: 2,
    borderColor: COLORS.teal200,
    paddingVertical: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  importBtnText: {
    color: COLORS.teal700,
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  disabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.97 }],
  },
});
