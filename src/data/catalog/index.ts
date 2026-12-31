import { CategoryId } from '../../types';
import { normalizeName } from '../../utils/text';
import { OfflineCardEntry } from './types';

import archaeologyData from './archaeology.json';
import bilimTeknolojiData from './bilim_teknoloji.json';
import dogaData from './doga.json';
import duygularData from './duygular.json';
import esyalarData from './esyalar.json';
import gidaBesinData from './gida_besin.json';
import hayvanlarData from './hayvanlar.json';
import legenderisData from './legenderis.json';
import mesleklerData from './meslekler.json';
import meyvelerData from './meyveler.json';
import sanatKulturData from './sanat_kultur.json';
import sebzelerData from './sebzeler.json';
import sporData from './spor.json';
import tarimBitkilerData from './tarim_bitkiler.json';
import tasitlarData from './tasitlar.json';
import uzayData from './uzay.json';
import vucudumuzData from './vucudumuz.json';
import yapilarData from './yapilar.json';

const CATALOG_BY_CATEGORY: Record<CategoryId, OfflineCardEntry[]> = {
  hayvanlar: hayvanlarData as OfflineCardEntry[],
  doga: dogaData as OfflineCardEntry[],
  meslekler: mesleklerData as OfflineCardEntry[],
  duygular: duygularData as OfflineCardEntry[],
  vucudumuz: vucudumuzData as OfflineCardEntry[],
  bilim_teknoloji: bilimTeknolojiData as OfflineCardEntry[],
  archaeology: archaeologyData as OfflineCardEntry[],
  legenderis: legenderisData as OfflineCardEntry[],
  yapilar: yapilarData as OfflineCardEntry[],
  meyveler: meyvelerData as OfflineCardEntry[],
  sebzeler: sebzelerData as OfflineCardEntry[],
  tarim_bitkiler: tarimBitkilerData as OfflineCardEntry[],
  sanat_kultur: sanatKulturData as OfflineCardEntry[],
  spor: sporData as OfflineCardEntry[],
  gida_besin: gidaBesinData as OfflineCardEntry[],
  esyalar: esyalarData as OfflineCardEntry[],
  tasitlar: tasitlarData as OfflineCardEntry[],
  uzay: uzayData as OfflineCardEntry[],
};

const cardIndex = new Map<string, OfflineCardEntry>();
const nameOnlyIndex = new Map<string, { categoryId: CategoryId; entry: OfflineCardEntry }>();

(Object.keys(CATALOG_BY_CATEGORY) as CategoryId[]).forEach((catId) => {
  const entries = CATALOG_BY_CATEGORY[catId] || [];
  entries.forEach((entry) => {
    const key = `${catId}:${normalizeName(entry.tr)}`;
    cardIndex.set(key, entry);
    const norm = normalizeName(entry.tr);
    if (!nameOnlyIndex.has(norm)) {
      nameOnlyIndex.set(norm, { categoryId: catId, entry });
    }
  });
});

export const getOfflineCard = (
  categoryId: CategoryId,
  nameTr: string,
): OfflineCardEntry | null => {
  const exact = cardIndex.get(`${categoryId}:${normalizeName(nameTr)}`);
  if (exact) return exact;
  const fallback = nameOnlyIndex.get(normalizeName(nameTr));
  return fallback ? fallback.entry : null;
};

export const findOfflineCardByName = (
  nameTr: string,
): { categoryId: CategoryId; entry: OfflineCardEntry } | null => {
  return nameOnlyIndex.get(normalizeName(nameTr)) ?? null;
};

export const getOfflineCategoryCards = (categoryId: CategoryId): OfflineCardEntry[] => {
  return CATALOG_BY_CATEGORY[categoryId] || [];
};

export const getTotalOfflineCardCount = (): number => cardIndex.size;
