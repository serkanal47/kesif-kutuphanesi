import { Category, CategoryId } from '../types';

export const CATEGORIES: Category[] = [
  { id: 'hayvanlar', name: 'Hayvanlar', color: '#FB923C', textColor: '#EA580C', lightBg: '#FFF7ED' },
  { id: 'doga', name: 'Doğa & Çevre', color: '#10B981', textColor: '#047857', lightBg: '#ECFDF5' },
  { id: 'meslekler', name: 'Meslekler & Görevler', color: '#06B6D4', textColor: '#0E7490', lightBg: '#ECFEFF' },
  { id: 'duygular', name: 'Duygular & Yüzler', color: '#E879F9', textColor: '#C026D3', lightBg: '#FDF4FF' },
  { id: 'vucudumuz', name: 'Vücudumuz & Sağlık', color: '#FB7185', textColor: '#E11D48', lightBg: '#FFF1F2' },
  { id: 'bilim_teknoloji', name: 'Bilim & Teknoloji', color: '#14B8A6', textColor: '#0F766E', lightBg: '#F0FDFA' },
  { id: 'archaeology', name: 'Arkeoloji', color: '#B45309', textColor: '#78350F', lightBg: '#FEF3C7' },
  { id: 'legenderis', name: 'Efsaneler', color: '#7C3AED', textColor: '#5B21B6', lightBg: '#EDE9FE' },
  { id: 'yapilar', name: 'Yapılar', color: '#D97706', textColor: '#92400E', lightBg: '#FEF3C7' },
  { id: 'meyveler', name: 'Meyveler', color: '#F87171', textColor: '#DC2626', lightBg: '#FEF2F2' },
  { id: 'sebzeler', name: 'Sebzeler', color: '#22C55E', textColor: '#15803D', lightBg: '#F0FDF4' },
  { id: 'tarim_bitkiler', name: 'Bitkiler & Çiçekler', color: '#84CC16', textColor: '#4D7C0F', lightBg: '#F7FEE7' },
  { id: 'sanat_kultur', name: 'Sanat & Kültür', color: '#F472B6', textColor: '#DB2777', lightBg: '#FDF2F8' },
  { id: 'spor', name: 'Spor', color: '#EC4899', textColor: '#BE185D', lightBg: '#FCE7F3' },
  { id: 'gida_besin', name: 'Gıdalar & Besinler', color: '#EAB308', textColor: '#A16207', lightBg: '#FEFCE8' },
  { id: 'esyalar', name: 'Ev & Günlük Yaşam', color: '#60A5FA', textColor: '#2563EB', lightBg: '#EFF6FF' },
  { id: 'tasitlar', name: 'Taşıtlar & Makineler', color: '#C084FC', textColor: '#9333EA', lightBg: '#FAF5FF' },
  { id: 'uzay', name: 'Uzay & Gezegenler', color: '#818CF8', textColor: '#4F46E5', lightBg: '#EEF2FF' },
];

export const CATEGORY_MAP: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, cat) => {
    acc[cat.id] = cat;
    return acc;
  },
  {} as Record<CategoryId, Category>,
);

export const getCategoryById = (id?: string | null): Category => {
  if (!id) return CATEGORIES[0];
  return CATEGORY_MAP[id as CategoryId] ?? CATEGORIES[0];
};
