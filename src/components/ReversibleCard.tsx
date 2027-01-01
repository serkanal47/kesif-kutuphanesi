import { LinearGradient } from 'expo-linear-gradient';
import { RefreshCw, Sparkles } from 'lucide-react-native';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getCategoryById } from '../constants/categories';
import { COLORS, SHADOWS } from '../constants/theme';
import { playSfx } from '../services/soundService';
import { DiscoveryCard, NewDiscoveryCard } from '../types';
import { hapticLight } from '../utils/haptics';
import { CardImage } from './CardImage';
import { CategoryIcon } from './CategoryIcon';

interface ReversibleCardProps {
  card: DiscoveryCard | NewDiscoveryCard;
  isFlipped: boolean;
  setIsFlipped: (flipped: boolean) => void;
  children?: React.ReactNode;
  extraTopRight?: React.ReactNode;
  disableFlipBack?: boolean;
}

export const ReversibleCard: React.FC<ReversibleCardProps> = ({
  card,
  isFlipped,
  setIsFlipped,
  children,
  extraTopRight,
  disableFlipBack = false,
}) => {
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;
  const catObj = getCategoryById(card.category);

  useEffect(() => {
    fadeAnim.setValue(0.78);
    scaleAnim.setValue(0.95);
    tiltAnim.setValue(isFlipped ? -1 : 1);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 85,
        useNativeDriver: true,
      }),
      Animated.spring(tiltAnim, {
        toValue: 0,
        friction: 8,
        tension: 70,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isFlipped, card.name, fadeAnim, scaleAnim, tiltAnim]);

  const rotateY = tiltAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-14deg', '0deg', '14deg'],
  });

  if (!isFlipped) {
    return (
      <Animated.View
        style={[
          styles.frontWrapper,
          {
            opacity: fadeAnim,
            transform: [{ perspective: 1200 }, { rotateY }, { scale: scaleAnim }],
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kartı çevirip detayları görmek için dokunun"
          onPress={() => {
            hapticLight();
            playSfx('card_flip');
            setIsFlipped(true);
          }}
          style={({ pressed }) => [
            styles.frontCard,
            { borderColor: `${catObj.color}55` },
            pressed && styles.pressedCard,
          ]}
        >
          <CardImage
            category={card.category}
            name={card.name}
            imageUrl={card.imageUrl}
            style={styles.frontImage}
            accessibilityLabel="Keşif Görseli"
          />

          {/* Kategori tema etiketi (kelime adını kesinlikle gizli tutar) */}
          <View style={styles.frontTopBadge} pointerEvents="none">
            <View
              style={[
                styles.frontCatIconDot,
                { backgroundColor: catObj.color },
              ]}
            >
              <CategoryIcon categoryId={catObj.id} size={13} color="#FFFFFF" />
            </View>
            <Text style={styles.frontCatText}>{catObj.name}</Text>
          </View>

          {/* Ön yüzde isim ve metin gösterilmez; sadece dokunup çevirme ipucu yer alır */}
          <LinearGradient
            colors={['transparent', 'rgba(15, 23, 42, 0.58)']}
            style={styles.frontOverlay}
            pointerEvents="none"
          >
            <View style={styles.hintPill}>
              <Sparkles size={15} color={COLORS.amber300} strokeWidth={2.5} />
              <Text style={styles.hintText}>DOKUN & KEŞFET</Text>
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      accessibilityLabel={`${card.name} Bilgi Kartı`}
      style={[
        styles.backCard,
        {
          opacity: fadeAnim,
          transform: [{ perspective: 1200 }, { rotateY }, { scale: scaleAnim }],
        },
      ]}
    >
      <View
        style={[styles.backAccentStrip, { backgroundColor: catObj.color }]}
      />

      {!disableFlipBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kartı Geri Çevir"
          onPress={() => {
            hapticLight();
            playSfx('card_flip');
            setIsFlipped(false);
          }}
          style={({ pressed }) => [
            styles.flipBackBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
          ]}
        >
          <RefreshCw size={20} color={COLORS.slate700} strokeWidth={2.4} />
        </Pressable>
      )}

      {extraTopRight}

      <View style={styles.backImageBox}>
        <CardImage
          category={card.category}
          name={card.name}
          imageUrl={card.imageUrl}
          style={styles.backImage}
          accessibilityLabel={card.name}
        />
        <View style={styles.backCatPill} pointerEvents="none">
          <View
            style={[styles.frontCatIconDot, { backgroundColor: catObj.color }]}
          >
            <CategoryIcon categoryId={catObj.id} size={12} color="#FFFFFF" />
          </View>
          <Text style={styles.backCatPillText}>{catObj.name}</Text>
        </View>
      </View>

      <View style={styles.backBody}>{children}</View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  frontWrapper: {
    width: '100%',
  },
  frontCard: {
    width: '100%',
    aspectRatio: 3 / 4,
    minHeight: 420,
    backgroundColor: COLORS.slate900,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 3.5,
    ...SHADOWS.lg,
  },
  pressedCard: {
    transform: [{ scale: 0.98 }],
  },
  frontImage: {
    width: '100%',
    height: '100%',
  },
  frontTopBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingLeft: 6,
    paddingRight: 13,
    paddingVertical: 5,
    borderRadius: 99,
  },
  frontCatIconDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frontCatText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  frontOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 148,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 22,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 99,
    ...SHADOWS.md,
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  backCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    ...SHADOWS.lg,
    position: 'relative',
  },
  backAccentStrip: {
    height: 5,
    width: '100%',
  },
  flipBackBtn: {
    position: 'absolute',
    top: 20,
    left: 18,
    zIndex: 30,
    backgroundColor: 'rgba(255,255,255,0.94)',
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  backImageBox: {
    width: '100%',
    height: 272,
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 14,
    paddingTop: 14,
    position: 'relative',
  },
  backImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  backCatPill: {
    position: 'absolute',
    bottom: 12,
    left: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingLeft: 5,
    paddingRight: 11,
    paddingVertical: 4,
    borderRadius: 99,
    ...SHADOWS.sm,
  },
  backCatPillText: {
    fontSize: 11,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  backBody: {
    padding: 20,
  },
});
