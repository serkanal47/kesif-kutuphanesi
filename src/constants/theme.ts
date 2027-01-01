import { Platform } from 'react-native';

export const COLORS = {
  background: '#F4F6FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  surfaceSubtle: '#EEF2F7',
  border: '#E2E8F0',
  borderLight: '#F1F5F9',

  textPrimary: '#1E293B',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textSubtle: '#94A3B8',

  sky50: '#F0F9FF',
  sky100: '#E0F2FE',
  sky200: '#BAE6FD',
  sky400: '#38BDF8',
  sky500: '#0EA5E9',
  sky600: '#0284C7',
  sky700: '#0369A1',

  indigo50: '#EEF2FF',
  indigo100: '#E0E7FF',
  indigo200: '#C7D2FE',
  indigo300: '#A5B4FC',
  indigo400: '#818CF8',
  indigo500: '#6366F1',
  indigo600: '#4F46E5',
  indigo700: '#4338CA',
  indigo800: '#3730A3',
  indigo900: '#312E81',

  purple50: '#FAF5FF',
  purple100: '#F3E8FF',
  purple400: '#C084FC',
  purple600: '#9333EA',
  purple700: '#7E22CE',
  purple900: '#581C87',

  fuchsia50: '#FDF4FF',
  fuchsia100: '#FAE8FF',
  fuchsia300: '#F0ABFC',
  fuchsia600: '#C026D3',

  teal50: '#F0FDFA',
  teal100: '#CCFBF1',
  teal200: '#99F6E4',
  teal500: '#14B8A6',
  teal600: '#0D9488',
  teal700: '#0F766E',

  amber50: '#FFFBEB',
  amber100: '#FEF3C7',
  amber200: '#FDE68A',
  amber300: '#FCD34D',
  amber400: '#FBBF24',
  amber500: '#F59E0B',
  amber600: '#D97706',
  amber800: '#92400E',
  amber900: '#78350F',

  red50: '#FEF2F2',
  red100: '#FEE2E2',
  red400: '#F87171',
  red500: '#EF4444',
  red600: '#DC2626',
  red700: '#B91C1C',

  green100: '#DCFCE7',
  green500: '#22C55E',
  green600: '#16A34A',
  green700: '#15803D',

  blue50: '#EFF6FF',
  blue100: '#DBEAFE',
  blue500: '#3B82F6',
  blue600: '#2563EB',
  blue700: '#1D4ED8',

  pink100: '#FCE7F3',
  pink400: '#F472B6',

  emerald100: '#D1FAE5',
  emerald400: '#34D399',

  slate700: '#334155',
  slate800: '#1E293B',
  slate900: '#0F172A',
} as const;

export const SHADOWS = {
  sm: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
    },
    default: {
      elevation: 2,
    },
  }),
  md: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 14,
    },
    default: {
      elevation: 5,
    },
  }),
  lg: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.16,
      shadowRadius: 24,
    },
    default: {
      elevation: 10,
    },
  }),
};

export const LAYOUT = {
  maxContentWidth: 560,
  horizontalPadding: 16,
};
