// Baloo 2: rounded and playful like before, and it has every Turkish letter (Fredoka lacked ş, ğ, İ).
export const colors = {
  bg: '#FFF8EC',
  card: '#FFFFFF',
  ink: '#2B2D42',
  inkSoft: '#6B6E85',
  line: '#EADFCB',
  primary: '#7B5CFF',
  sun: '#FFC93C',
  mint: '#3DDC97',
  coral: '#FF6B6B',
  sky: '#4CC9F0',
  pink: '#FF8FC7',
} as const;

export const radius = {
  sm: 12,
  md: 20,
  lg: 28,
} as const;

export const shadow = {
  shadowColor: '#2B2D42',
  shadowOpacity: 0.12,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const;

/** Fredoka is loaded in the root layout. Use these instead of fontWeight (Android ignores weights on custom fonts). */
export const fonts = {
  regular: 'Baloo2_400Regular',
  medium: 'Baloo2_500Medium',
  semibold: 'Baloo2_600SemiBold',
  bold: 'Baloo2_700Bold',
} as const;
