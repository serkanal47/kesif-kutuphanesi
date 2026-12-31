import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { BASE_WORDS } from '../constants/baseWords';
import {
  AddedDiscoveryItem,
  BackupData,
  DeletedWord,
  DiscoveryCard,
  ImportPreview,
} from '../types';
import { normalizeName } from '../utils/text';
import { imageUriToPortableDataUri } from './imageService';

export const exportBackupFile = async (params: {
  knownCards: DiscoveryCard[];
  deletedWords: DeletedWord[];
  addedDiscovery: AddedDiscoveryItem[];
}): Promise<boolean> => {
  const portableKnown = await Promise.all(
    params.knownCards.map(async ({ id: _id, ...rest }) => ({
      ...rest,
      imageUrl: await imageUriToPortableDataUri(rest.imageUrl),
    })),
  );

  const cleanDeleted = params.deletedWords.map(({ id: _id, ...rest }) => rest);
  const cleanAdded = params.addedDiscovery.map(({ id: _id, ...rest }) => rest);

  const payload: BackupData = {
    knownCards: portableKnown,
    deletedWords: cleanDeleted,
    addedDiscovery: cleanAdded,
    exportDate: new Date().toISOString(),
    appVersion: '1.0.0',
  };

  const dateStr = new Date().toISOString().split('T')[0];
  const file = new File(Paths.cache, `discovery_kids_backup_${dateStr}.json`);
  file.write(JSON.stringify(payload), { encoding: 'utf8' });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Bu cihazda paylaşım menüsü desteklenmiyor.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Keşif Kütüphanesi Yedek Dosyasını Kaydet',
    UTI: 'public.json',
  });

  return true;
};

export const pickAndParseBackupFile = async (current: {
  knownCards: DiscoveryCard[];
  deletedWords: DeletedWord[];
  addedDiscovery: AddedDiscoveryItem[];
}): Promise<ImportPreview | null> => {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (picked.canceled || !picked.assets || picked.assets.length === 0) {
    return null;
  }

  const asset = picked.assets[0];
  const file = new File(asset.uri);
  const rawText = await file.text();
  const importedData = JSON.parse(rawText) as {
    knownCards?: Array<Partial<DiscoveryCard & { tr?: string }>>;
    deletedWords?: Array<Partial<DeletedWord>>;
    hiddenWords?: Array<Partial<DeletedWord>>;
    addedDiscovery?: Array<Partial<AddedDiscoveryItem>>;
    customPool?: Array<Partial<AddedDiscoveryItem>>;
  };

  if (!Array.isArray(importedData.knownCards)) {
    throw new Error('Geçersiz yedek dosyası formatı.');
  }

  const currentKnownNames = new Set(current.knownCards.map((c) => normalizeName(c.name)));
  const currentDiscoveryNames = new Set(
    current.addedDiscovery.map((c) => normalizeName(c.tr || c.name)),
  );
  const currentDeletedNames = new Set(
    current.deletedWords.map((c) => normalizeName(c.name)),
  );
  const baseNames = new Set(
    Object.values(BASE_WORDS)
      .flat()
      .map((w) => normalizeName(w.tr)),
  );

  const newKnown: Partial<DiscoveryCard & { tr?: string }>[] = [];
  const tempKnownSet = new Set(currentKnownNames);
  (importedData.knownCards || []).forEach((c) => {
    const lowerName = normalizeName(c.name || c.tr);
    if (lowerName && !tempKnownSet.has(lowerName)) {
      newKnown.push(c);
      tempKnownSet.add(lowerName);
    }
  });

  const newDeleted: Partial<DeletedWord>[] = [];
  const tempDeletedSet = new Set(currentDeletedNames);
  (importedData.deletedWords || importedData.hiddenWords || []).forEach((c) => {
    const lowerName = normalizeName(c.name);
    if (lowerName && !tempDeletedSet.has(lowerName)) {
      newDeleted.push(c);
      tempDeletedSet.add(lowerName);
    }
  });

  const newDiscovery: Partial<AddedDiscoveryItem>[] = [];
  const tempDiscoverySet = new Set(currentDiscoveryNames);
  (importedData.addedDiscovery || importedData.customPool || []).forEach((c) => {
    const lowerName = normalizeName(c.tr || c.name);
    if (
      lowerName &&
      !tempKnownSet.has(lowerName) &&
      !tempDeletedSet.has(lowerName) &&
      !baseNames.has(lowerName) &&
      !tempDiscoverySet.has(lowerName)
    ) {
      newDiscovery.push(c);
      tempDiscoverySet.add(lowerName);
    }
  });

  return { newKnown, newDeleted, newDiscovery };
};
