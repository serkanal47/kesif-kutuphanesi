import { LinearGradient } from 'expo-linear-gradient';
import { ShieldCheck, Sparkles, Trophy } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, LAYOUT, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticSelection } from '../utils/haptics';

export const AppHeader: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { levelInfo, setShowProfile, requestParentalGate } = useApp();

  return (
    <View style={[styles.outer, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.inner}>
        <View style={styles.brandRow}>
          <LinearGradient
            colors={[COLORS.indigo500, COLORS.purple600]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoBadge}
          >
            <Sparkles color="#FFFFFF" size={22} strokeWidth={2.3} />
          </LinearGradient>
          <View>
            <Text style={styles.title} numberOfLines={1}>
              KEŞİF KÜTÜPHANESİ
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ebeveyn Ayarları ve Gizlilik"
            onPress={() => {
              hapticSelection();
              requestParentalGate('settings');
            }}
            style={({ pressed }) => [
              styles.settingsBtn,
              pressed && styles.pressed,
            ]}
          >
            <ShieldCheck size={19} color={COLORS.textMuted} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Kullanıcı Profilini Aç, Seviye ${levelInfo.level}`}
            onPress={() => {
              hapticSelection();
              setShowProfile(true);
            }}
            style={({ pressed }) => [
              styles.profileBtn,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.profileTextCol}>
              <Text style={styles.levelLabel}>SEVİYE {levelInfo.level}</Text>
              <Text style={styles.profileLabel}>Profilim</Text>
            </View>
            <Trophy size={20} color={COLORS.sky500} strokeWidth={2.3} />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    ...SHADOWS.sm,
    zIndex: 20,
  },
  inner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    borderRadius: 14,
  },
  profileTextCol: {
    alignItems: 'flex-end',
  },
  levelLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.textSubtle,
    letterSpacing: 0.4,
  },
  profileLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.sky600,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
