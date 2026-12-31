import { CheckCircle2, Search, Upload } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticMedium } from '../utils/haptics';

export const ImportPreviewModal: React.FC = () => {
  const { importPreview, setImportPreview, executeImportBackup } = useApp();

  if (!importPreview) return null;

  return (
    <Modal
      visible={Boolean(importPreview)}
      transparent
      animationType="fade"
      onRequestClose={() => setImportPreview(null)}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Upload size={36} color={COLORS.teal600} strokeWidth={2.2} />
          </View>
          <Text style={styles.title}>Yedek Bulundu!</Text>

          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryLabelRow}>
                <CheckCircle2 size={16} color={COLORS.sky500} strokeWidth={2.4} />
                <Text style={styles.summaryLabel}>Yeni Öğrenilmiş</Text>
              </View>
              <View style={[styles.countPill, { backgroundColor: COLORS.sky100 }]}>
                <Text style={[styles.countPillText, { color: COLORS.sky600 }]}>
                  {importPreview.newKnown.length}
                </Text>
              </View>
            </View>

            <View style={styles.summaryRow}>
              <View style={styles.summaryLabelRow}>
                <Search size={16} color={COLORS.indigo500} strokeWidth={2.4} />
                <Text style={styles.summaryLabel}>Yeni Keşfedilecek</Text>
              </View>
              <View style={[styles.countPill, { backgroundColor: COLORS.indigo100 }]}>
                <Text style={[styles.countPillText, { color: COLORS.indigo600 }]}>
                  {importPreview.newDiscovery.length}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.note}>
            * MEVCUT KELİMELERİN GÜVENDE KALIR, SADECE YENİ KAYITLAR ARŞİVİNE EKLENİR.
          </Text>

          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="İptal et"
              onPress={() => setImportPreview(null)}
              style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>Vazgeç</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Yedeği aktar"
              onPress={() => {
                hapticMedium();
                executeImportBackup();
              }}
              style={({ pressed }) => [styles.importBtn, pressed && styles.pressed]}
            >
              <Text style={styles.importText}>İçe Aktar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.76)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: 30,
    padding: 26,
    alignItems: 'center',
    gap: 16,
    ...SHADOWS.lg,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.teal100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  summaryBox: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textMuted,
  },
  countPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  countPillText: {
    fontSize: 15,
    fontWeight: '900',
  },
  note: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textSubtle,
    textAlign: 'center',
    lineHeight: 16,
    letterSpacing: 0.7,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.textSecondary,
  },
  importBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 18,
    backgroundColor: COLORS.teal500,
    alignItems: 'center',
    ...SHADOWS.sm,
  },
  importText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
