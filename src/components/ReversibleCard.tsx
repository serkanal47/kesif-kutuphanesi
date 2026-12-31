import { LinearGradient } from 'expo-linear-gradient';
import { RefreshCw, Sparkles } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLORS, SHADOWS } from '../constants/theme';
import { getBundledCardImage } from '../data/catalog/localImages';
import { buildFallbackImageUrl } from '../services/imageService';
import { DiscoveryCard, NewDiscoveryCard } from '../types';
import { hapticLight } from '../utils/haptics';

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
  const [imgError, setImgError] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    setImgError(false);
  }, [card.imageUrl, card.name]);

  useEffect(() => {
    fadeAnim.setValue(0.85);
    scaleAnim.setValue(0.97);
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isFlipped, fadeAnim, scaleAnim]);

  const bundledSource = getBundledCardImage(card.category, card.name);
  const resolvedUri =
    !imgError && card.imageUrl && !card.imageUrl.startsWith('bundled://')
      ? card.imageUrl
      : buildFallbackImageUrl(card.name);
  const imageSource = bundledSource ?? { uri: resolvedUri };

  if (!isFlipped) {
    return (
      <Animated.View
        style={[
          styles.frontWrapper,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kartı çevirip detayları görmek için dokunun"
          onPress={() => {
            hapticLight();
            setIsFlipped(true);
          }}
          style={({ pressed }) => [
            styles.frontCard,
            pressed && styles.pressedCard,
          ]}
        >
          <Image
            source={imageSource}
            style={styles.frontImage}
            resizeMode="cover"
            onError={() => setImgError(true)}
            accessibilityLabel="Keşif Görseli"
          />

          {/* Ön yüzde isim ve metin gösterilmez; sadece dokunup çevirme ipucu yer alır */}
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.45)']}
            style={styles.frontOverlay}
            pointerEvents="none"
          >
            <View style={styles.hintPill}>
              <Sparkles size={16} color={COLORS.amber300} strokeWidth={2.4} />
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
        { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
      ]}
    >
      {!disableFlipBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kartı Geri Çevir"
          onPress={() => {
            hapticLight();
            setIsFlipped(false);
          }}
          style={({ pressed }) => [
            styles.flipBackBtn,
            pressed && { opacity: 0.8, transform: [{ scale: 0.94 }] },
          ]}
        >
          <RefreshCw size={22} color={COLORS.slate700} strokeWidth={2.3} />
        </Pressable>
      )}

      {extraTopRight}

      <View style={styles.backImageBox}>
        <Image
          source={imageSource}
          style={styles.backImage}
          resizeMode="cover"
          onError={() => setImgError(true)}
          accessibilityLabel={card.name}
        />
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
    borderWidth: 4,
    borderColor: COLORS.surfaceSubtle,
    ...SHADOWS.lg,
  },
  pressedCard: {
    transform: [{ scale: 0.98 }],
  },
  frontImage: {
    width: '100%',
    height: '100%',
  },
  frontOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 140,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 22,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.68)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 99,
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  backCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.borderLight,
    ...SHADOWS.lg,
    position: 'relative',
  },
  flipBackBtn: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 30,
    backgroundColor: 'rgba(255,255,255,0.92)',
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.md,
  },
  backImageBox: {
    width: '100%',
    height: 268,
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  backImage: {
    width: '100%',
    height: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  backBody: {
    padding: 22,
  },
});
