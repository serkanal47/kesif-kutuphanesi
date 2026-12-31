import { LinearGradient } from 'expo-linear-gradient';
import { Trophy, XCircle } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { useApp } from '../context/AppContext';
import { hapticLight } from '../utils/haptics';

export const ProfileModal: React.FC = () => {
  const {
    showProfile,
    setShowProfile,
    levelInfo,
    knownCards,
    requestParentalGate,
  } = useApp();

  return (
    <Modal
      visible={showProfile}
      transparent
      animationType="fade"
      onRequestClose={() => setShowProfile(false)}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profili Kapat"
            onPress={() => setShowProfile(false)}
            style={styles.closeBtn}
          >
            <XCircle size={26} color={COLORS.textMuted} strokeWidth={2.2} />
          </Pressable>

          <View style={styles.trophyArea}>
            <LinearGradient
              colors={[COLORS.indigo500, COLORS.sky500]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.trophyCircle}
            >
              <Trophy size={52} color="#FFFFFF" strokeWidth={2} />
            </LinearGradient>
            <View style={styles.levelPill}>
              <Text style={styles.levelPillText}>SEVİYE {levelInfo.level}</Text>
            </View>
          </View>

          <View style={styles.titleBlock}>
            <Text style={styles.rankTitle}>{levelInfo.title}</Text>
            <Text style={styles.subtitle}>
              Trilingüal Bellek:{' '}
              <Text style={styles.subtitleCount}>{knownCards.length} Kelime</Text>
            </Text>
          </View>

          <View style={styles.progressBox}>
            <View style={styles.progressLabels}>
              <Text style={styles.progressLabel}>GELİŞİM</Text>
              <Text style={styles.progressLabel}>
                {levelInfo.currentXP} / {levelInfo.cardsPerLevel}
              </Text>
            </View>
            <View
              style={styles.progressTrack}
              accessibilityLabel={`Sonraki seviyeye yüzde ${Math.round(levelInfo.progressToNext)}`}
            >
              <LinearGradient
                colors={[COLORS.sky400, COLORS.indigo500]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.progressFill,
                  { width: `${Math.min(100, Math.max(0, levelInfo.progressToNext))}%` },
                ]}
              />
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tüm kullanıcı verilerini sıfırla"
            onPress={() => {
              hapticLight();
              setShowProfile(false);
              requestParentalGate('reset');
            }}
            style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.resetBtnText}>HAFIZAYI SIFIRLA (EBEVEYN)</Text>
          </Pressable>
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
    maxWidth: 370,
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 26,
    alignItems: 'center',
    gap: 22,
    position: 'relative',
    ...SHADOWS.lg,
  },
  closeBtn: {
    position: 'absolute',
    top: 18,
    right: 18,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  trophyArea: {
    paddingTop: 12,
    alignItems: 'center',
    position: 'relative',
  },
  trophyCircle: {
    width: 118,
    height: 118,
    borderRadius: 59,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: COLORS.indigo50,
    ...SHADOWS.md,
  },
  levelPill: {
    position: 'absolute',
    bottom: -12,
    backgroundColor: COLORS.slate800,
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    ...SHADOWS.sm,
  },
  levelPillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  titleBlock: {
    alignItems: 'center',
    marginTop: 6,
  },
  rankTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textMuted,
    marginTop: 6,
  },
  subtitleCount: {
    color: COLORS.sky600,
    fontWeight: '900',
  },
  progressBox: {
    width: '100%',
    backgroundColor: COLORS.surfaceMuted,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textSubtle,
    letterSpacing: 0.7,
  },
  progressTrack: {
    height: 14,
    borderRadius: 99,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  resetBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  resetBtnText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.red400,
    letterSpacing: 1,
  },
});
