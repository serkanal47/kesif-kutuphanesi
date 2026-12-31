import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { createId } from '../utils/text';

const CARD_IMAGES_DIR_NAME = 'card_images';

const ensureImagesDirectory = (): Directory => {
  const dir = new Directory(Paths.document, CARD_IMAGES_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
};

/**
 * Compresses an image (base64 data URI or local file URI) natively using expo-image-manipulator.
 * Returns a compressed data URI suitable for Firestore or portable JSON backups.
 */
export const compressImageToDataUri = async (
  sourceUri: string,
  maxWidth = 440,
  quality = 0.68,
): Promise<string> => {
  if (!sourceUri || sourceUri.startsWith('bundled://')) return sourceUri;
  if (Platform.OS === 'web') return sourceUri;

  let tempInputFile: File | null = null;
  try {
    let inputUri = sourceUri;

    if (sourceUri.startsWith('data:image')) {
      const base64Match = sourceUri.match(/^data:image\/(\w+);base64,(.+)$/);
      if (!base64Match) return sourceUri;
      const ext = base64Match[1] === 'png' ? 'png' : 'jpg';
      tempInputFile = new File(Paths.cache, `tmp_img_${createId()}.${ext}`);
      tempInputFile.write(base64Match[2], { encoding: 'base64' });
      inputUri = tempInputFile.uri;
    }

    const context = ImageManipulator.manipulate(inputUri);
    context.resize({ width: maxWidth });
    const rendered = await context.renderAsync();
    const result = await rendered.saveAsync({
      compress: quality,
      format: SaveFormat.JPEG,
      base64: true,
    });

    if (result.base64) {
      return `data:image/jpeg;base64,${result.base64}`;
    }
    return sourceUri;
  } catch {
    return sourceUri;
  } finally {
    if (tempInputFile && tempInputFile.exists) {
      try {
        tempInputFile.delete();
      } catch {
        // Ignore temp cleanup failure
      }
    }
  }
};

/**
 * Saves an image into the app's persistent document directory for fast, lightweight local storage.
 * Keeps AsyncStorage small so iOS memory and storage stay healthy even with 1,000+ cards.
 */
export const persistImageLocally = async (
  sourceUri: string,
  cardId?: string,
): Promise<string> => {
  if (!sourceUri || sourceUri.startsWith('bundled://') || Platform.OS === 'web') {
    return sourceUri;
  }
  if (sourceUri.startsWith('file://') && sourceUri.includes(CARD_IMAGES_DIR_NAME)) {
    return sourceUri;
  }

  let tempDownloadedFile: File | null = null;
  try {
    let localOrDataSource = sourceUri;

    if (sourceUri.startsWith('http://') || sourceUri.startsWith('https://')) {
      const targetTemp = new File(Paths.cache, `dl_${createId()}.jpg`);
      tempDownloadedFile = await File.downloadFileAsync(sourceUri, targetTemp, {
        idempotent: true,
        headers: {
          'User-Agent': 'KesifKutuphanesi/1.0 (iOS Educational App)',
        },
      });
      localOrDataSource = tempDownloadedFile.uri;
    }

    const compressedDataUri = await compressImageToDataUri(localOrDataSource, 480, 0.72);
    const base64Match = compressedDataUri.match(/^data:image\/\w+;base64,(.+)$/);
    if (!base64Match) return compressedDataUri;

    const dir = ensureImagesDirectory();
    const filename = `card_${cardId || createId()}.jpg`;
    const targetFile = new File(dir, filename);
    targetFile.write(base64Match[1], { encoding: 'base64' });
    return targetFile.uri;
  } catch {
    return sourceUri;
  } finally {
    if (tempDownloadedFile && tempDownloadedFile.exists) {
      try {
        tempDownloadedFile.delete();
      } catch {
        // Ignore cleanup failure
      }
    }
  }
};

/**
 * Converts a local file:// card image back into a portable base64 data URI for JSON backup export.
 */
export const imageUriToPortableDataUri = async (uri: string): Promise<string> => {
  if (!uri || !uri.startsWith('file://') || Platform.OS === 'web') {
    return uri;
  }

  try {
    const file = new File(uri);
    if (!file.exists) return uri;
    const base64 = await file.base64();
    return `data:image/jpeg;base64,${base64}`;
  } catch {
    return uri;
  }
};

/**
 * Removes a locally persisted card image file when a card is deleted or memory is reset.
 */
export const deleteLocalCardImage = (uri?: string): void => {
  if (!uri || !uri.startsWith('file://') || Platform.OS === 'web') return;
  if (!uri.includes(CARD_IMAGES_DIR_NAME)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Ignore file deletion errors
  }
};

export const clearAllLocalCardImages = (): void => {
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.document, CARD_IMAGES_DIR_NAME);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Ignore cleanup errors
  }
};

export const buildFallbackImageUrl = (label: string): string =>
  `https://placehold.co/600x600/1e293b/ffffff.png?text=${encodeURIComponent(label || 'Keşif')}`;
