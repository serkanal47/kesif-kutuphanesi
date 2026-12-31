import { LevelInfo } from '../types';

export const LEVEL_TITLES: readonly string[] = [
  'Acemi Kaşif',
  'Araştırmacı Çocuk',
  'Trilingüal Dedektif',
  'Doğa & Bilim Gözlemcisi',
  'Ansiklopedi Kurdu',
  'Dahi Profesör',
  'Genç Bilim İnsanı',
  'Efsanevi Kaşif',
];

export const CARDS_PER_LEVEL = 10;

export const getLevelInfo = (totalCards: number): LevelInfo => {
  const safeTotal = Math.max(0, totalCards);
  const level = Math.floor(safeTotal / CARDS_PER_LEVEL) + 1;
  const currentXP = safeTotal % CARDS_PER_LEVEL;
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  const progressToNext = (currentXP / CARDS_PER_LEVEL) * 100;
  return {
    level,
    title,
    currentXP,
    cardsPerLevel: CARDS_PER_LEVEL,
    progressToNext,
  };
};
