import { ImageSourcePropType } from 'react-native';
import { CategoryId } from '../../types';
import { normalizeName } from '../../utils/text';

/**
 * Registry of statically bundled offline card images (categoryId:normalizedTrName -> require(...)).
 * Populated category-by-category in Phase 2 so cards load 100% offline with zero network calls.
 */
const LOCAL_CARD_IMAGES: Record<string, ImageSourcePropType> = {};

export const getBundledCardImage = (
  categoryId: CategoryId,
  nameTr: string,
): ImageSourcePropType | null => {
  const key = `${categoryId}:${normalizeName(nameTr)}`;
  return LOCAL_CARD_IMAGES[key] ?? null;
};

export const getBundledImageCount = (): number =>
  Object.keys(LOCAL_CARD_IMAGES).length;
