import React, { useEffect, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { getBundledCardSprite } from '../data/catalog/localImages';
import { buildFallbackImageUrl } from '../services/imageService';
import { CategoryId } from '../types';

interface CardImageProps {
  category?: CategoryId;
  name?: string;
  imageUrl?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const parseBundledUri = (
  uri?: string,
): { categoryId: CategoryId; nameTr: string } | null => {
  if (!uri || !uri.startsWith('bundled://')) return null;
  const stripped = uri.replace('bundled://', '');
  const slashIdx = stripped.indexOf('/');
  if (slashIdx === -1) return null;
  return {
    categoryId: stripped.slice(0, slashIdx) as CategoryId,
    nameTr: decodeURIComponent(stripped.slice(slashIdx + 1)),
  };
};

/**
 * Renders either a 0ms offline tile from our 6x6 sprite-sheet atlas (all 1,528 built-in cards)
 * or a standard remote/local-file URI image (for user-created custom AI cards).
 * Uses exact `cover` geometry so square tiles never stretch or bleed adjacent tiles.
 */
export const CardImage: React.FC<CardImageProps> = React.memo(
  ({ category, name, imageUrl, style, accessibilityLabel }) => {
    const [box, setBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
    const [imgError, setImgError] = useState(false);

    useEffect(() => {
      setImgError(false);
    }, [imageUrl, name, category]);

    const parsed = parseBundledUri(imageUrl);
    const resolvedCategory = category || parsed?.categoryId;
    const resolvedName = name || parsed?.nameTr || '';

    const sprite =
      resolvedCategory && resolvedName
        ? getBundledCardSprite(resolvedCategory, resolvedName)
        : null;

    const handleLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width > 0 && height > 0 && (width !== box.w || height !== box.h)) {
        setBox({ w: width, h: height });
      }
    };

    if (sprite) {
      // Slightly oversize by 2px so subpixel rounding never reveals a 1px neighbor edge
      const tileSize = Math.max(box.w, box.h) + 2;
      const sheetW = tileSize * sprite.grid;
      const sheetH = tileSize * sprite.grid;
      const offsetX = -sprite.col * tileSize + (box.w - tileSize) / 2;
      const offsetY = -sprite.row * tileSize + (box.h - tileSize) / 2;

      return (
        <View
          style={[styles.container, style]}
          onLayout={handleLayout}
          accessibilityLabel={accessibilityLabel || resolvedName}
          accessible
        >
          {box.w > 0 && box.h > 0 && (
            <Image
              source={sprite.sheet}
              resizeMode="stretch"
              fadeDuration={0}
              style={{
                position: 'absolute',
                width: sheetW,
                height: sheetH,
                left: offsetX,
                top: offsetY,
              }}
            />
          )}
        </View>
      );
    }

    const fallbackUri =
      !imgError && imageUrl && !imageUrl.startsWith('bundled://')
        ? imageUrl
        : buildFallbackImageUrl(resolvedName || 'Keşif');

    return (
      <View style={[styles.container, style]}>
        <Image
          source={{ uri: fallbackUri }}
          style={styles.fill}
          resizeMode="cover"
          onError={() => setImgError(true)}
          accessibilityLabel={accessibilityLabel || resolvedName}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#1E293B',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
});
