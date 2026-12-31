import { ImageSourcePropType } from 'react-native';
import { CategoryId } from '../../types';
import { normalizeName } from '../../utils/text';
import spriteIndexRaw from './spriteIndex.json';

export const SPRITE_GRID = 6;

export interface BundledSpriteRef {
  sheet: ImageSourcePropType;
  row: number;
  col: number;
  grid: number;
}

const SPRITE_SHEETS: ImageSourcePropType[] = [
  require('../../../assets/sheets/sheet_00.jpg'),
  require('../../../assets/sheets/sheet_01.jpg'),
  require('../../../assets/sheets/sheet_02.jpg'),
  require('../../../assets/sheets/sheet_03.jpg'),
  require('../../../assets/sheets/sheet_04.jpg'),
  require('../../../assets/sheets/sheet_05.jpg'),
  require('../../../assets/sheets/sheet_06.jpg'),
  require('../../../assets/sheets/sheet_07.jpg'),
  require('../../../assets/sheets/sheet_08.jpg'),
  require('../../../assets/sheets/sheet_09.jpg'),
  require('../../../assets/sheets/sheet_10.jpg'),
  require('../../../assets/sheets/sheet_11.jpg'),
  require('../../../assets/sheets/sheet_12.jpg'),
  require('../../../assets/sheets/sheet_13.jpg'),
  require('../../../assets/sheets/sheet_14.jpg'),
  require('../../../assets/sheets/sheet_15.jpg'),
  require('../../../assets/sheets/sheet_16.jpg'),
  require('../../../assets/sheets/sheet_17.jpg'),
  require('../../../assets/sheets/sheet_18.jpg'),
  require('../../../assets/sheets/sheet_19.jpg'),
  require('../../../assets/sheets/sheet_20.jpg'),
  require('../../../assets/sheets/sheet_21.jpg'),
  require('../../../assets/sheets/sheet_22.jpg'),
  require('../../../assets/sheets/sheet_23.jpg'),
  require('../../../assets/sheets/sheet_24.jpg'),
  require('../../../assets/sheets/sheet_25.jpg'),
  require('../../../assets/sheets/sheet_26.jpg'),
  require('../../../assets/sheets/sheet_27.jpg'),
  require('../../../assets/sheets/sheet_28.jpg'),
  require('../../../assets/sheets/sheet_29.jpg'),
  require('../../../assets/sheets/sheet_30.jpg'),
  require('../../../assets/sheets/sheet_31.jpg'),
  require('../../../assets/sheets/sheet_32.jpg'),
  require('../../../assets/sheets/sheet_33.jpg'),
  require('../../../assets/sheets/sheet_34.jpg'),
  require('../../../assets/sheets/sheet_35.jpg'),
  require('../../../assets/sheets/sheet_36.jpg'),
  require('../../../assets/sheets/sheet_37.jpg'),
  require('../../../assets/sheets/sheet_38.jpg'),
  require('../../../assets/sheets/sheet_39.jpg'),
  require('../../../assets/sheets/sheet_40.jpg'),
  require('../../../assets/sheets/sheet_41.jpg'),
  require('../../../assets/sheets/sheet_42.jpg'),
  require('../../../assets/sheets/sheet_43.jpg'),
  require('../../../assets/sheets/sheet_44.jpg'),
];

const SPRITE_INDEX = spriteIndexRaw as unknown as Record<string, [number, number, number]>;

export const getBundledCardSprite = (
  categoryId: CategoryId,
  nameTr: string,
): BundledSpriteRef | null => {
  const key = `${categoryId}:${normalizeName(nameTr)}`;
  const coords = SPRITE_INDEX[key];
  if (!coords) return null;
  const [sheetIdx, row, col] = coords;
  const sheet = SPRITE_SHEETS[sheetIdx];
  if (!sheet) return null;
  return { sheet, row, col, grid: SPRITE_GRID };
};

export const hasBundledCardImage = (
  categoryId: CategoryId,
  nameTr: string,
): boolean => Boolean(SPRITE_INDEX[`${categoryId}:${normalizeName(nameTr)}`]);

export const getBundledImageCount = (): number =>
  Object.keys(SPRITE_INDEX).length;
