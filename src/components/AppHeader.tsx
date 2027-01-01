import { LinearGradient } from 'expo-linear-gradient';
import {
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCategoryById } from '../constants/categories';
import { COLORS, LAYOUT, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticSelection } from '../utils/haptics';

export const AppHeader: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {
    levelInfo,
    setShowProfile,
    requestParentalGate,
    sfxEnabled,
    ambientEnabled,
    activeAmbientCategory,
    toggleMasterSound,
    playSfx,
  } = useApp();

  const soundOn = sfxEnabled || ambientEnabled;
  const activeCat = activeAmbientCategory
    ? getCategoryById(activeAmbientCategory)
    : null;
  const xpPercent = Math.min(100, Math.max(8, levelInfo.progressToNext));

  return (
    <View style={[styles.outer, { paddingTop: Math.max(insets.top, 10) }]}>
      <View style={styles.inner}>
        <View style={styles.brandRow}>
          <LinearGradient
            colors={
              activeCat
                ? [activeCat.color, COLORS.indigo600]
                : [COLORS.indigo500, COLORS.purple600]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.logoBadge}
          >
            <Sparkles color="#FFFFFF" size={20} strokeWidth={2.4} />
          </LinearGradient>
          <View style={styles.titleCol}>
            <Text style={styles.title} numberOfLines={1}>
              KEŞİF KÜTÜPHANESİ
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {activeCat ? `♪ ${activeCat.name}` : 'Üç Dilli Ansiklopedi'}
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={soundOn ? 'Sesleri Kapat' : 'Sesleri Aç'}
            onPress={() => {
              hapticSelection();
              toggleMasterSound();
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              soundOn ? styles.soundBtnOn : styles.soundBtnOff,
              pressed && styles.pressed,
            ]}
          >
            {soundOn ? (
              <Volume2 size={18} color={COLORS.indigo600} strokeWidth={2.3} />
            ) : (
              <VolumeX size={18} color={COLORS.textSubtle} strokeWidth={2.2} />
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ebeveyn Ayarları ve Gizlilik"
            onPress={() => {
              hapticSelection();
              playSfx('tap');
              requestParentalGate('settings');
            }}
            style={({ pressed }) => [
              styles.iconBtn,
              pressed && styles.pressed,
            ]}
          >
            <ShieldCheck size={18} color={COLORS.textMuted} strokeWidth={2.2} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Kullanıcı Profilini Aç, Seviye ${levelInfo.level}`}
            onPress={() => {
              hapticSelection();
              playSfx('tap');
              setShowProfile(true);
            }}
            style={({ pressed }) => [
              styles.profileBtn,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.profileTextCol}>
              <Text style={styles.levelLabel}>SV {levelInfo.level}</Text>
              <View style={styles.xpTrack}>
                <View style={[styles.xpFill, { width: `${xpPercent}%` }]} />
              </View>
            </View>
            <LinearGradient
              colors={[COLORS.amber400, COLORS.amber500]}
              style={styles.trophyCircle}
            >
              <Trophy size={14} color="#FFFFFF" strokeWidth={2.5} />
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    backgroundColor: 'rgba(255,255,255,0.98)',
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
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.sm,
  },
  titleCol: {
    flexShrink: 1,
  },
  title: {
    fontSize: 14.5,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.textSubtle,
    marginTop: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundBtnOn: {
    backgroundColor: COLORS.indigo50,
    borderColor: COLORS.indigo100,
  },
  soundBtnOff: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderLight,
  },
  profileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 5,
    backgroundColor: COLORS.amber50,
    borderWidth: 1.5,
    borderColor: COLORS.amber200,
    borderRadius: 14,
  },
  profileTextCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  levelLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.amber800,
    letterSpacing: 0.3,
  },
  xpTrack: {
    width: 34,
    height: 4,
    borderRadius: 99,
    backgroundColor: COLORS.amber200,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: COLORS.amber500,
  },
  trophyCircle: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.95 }],
  },
});
