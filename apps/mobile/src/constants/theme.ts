export const BRAND = {
  name: 'StudyNest',
  tagline: 'Your Space. Your Focus. Your Success.',
  subtitle: 'Smart Study Centre & Reading Room',
  secureNotice: 'Protected by StudyNest Secure Auth',
} as const;

export interface ThemePalette {
  background: string;
  secondaryBg: string;
  surface: string;
  surfaceLight: string;
  surfaceElevated: string;
  border: string;
  borderSubtle: string;
  borderActive: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryDeep: string;
  accent: string;
  accentSoft: string;
  headerBg: string;
  tabBarBg: string;
  tabActiveBg: string;
  tabActiveTint: string;
  tabInactiveTint: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
  buttonBg: string;
  buttonText: string;
}

export const LIGHT_THEME: ThemePalette = {
  background: '#F4F8F5',
  secondaryBg: '#EDF4F2',
  surface: '#FFFFFF',
  surfaceLight: '#EDF4F2',
  surfaceElevated: '#FFFFFF',
  border: '#DCE8E5',
  borderSubtle: '#E8F1EF',
  borderActive: '#187F83',
  text: '#172C30',
  textSecondary: '#526A6D',
  textMuted: '#718589',
  primary: '#168B89',
  primaryDeep: '#123D43',
  accent: '#53D6D0',
  accentSoft: '#D8F0EC',
  headerBg: '#FFFFFF',
  tabBarBg: '#FFFFFF',
  tabActiveBg: '#D8F0EC',
  tabActiveTint: '#123D43',
  tabInactiveTint: '#718589',
  success: '#16866B',
  successBg: '#E6F5F0',
  warning: '#B77932',
  warningBg: '#FDF3E6',
  danger: '#C65353',
  dangerBg: '#FCECEC',
  info: '#327CA6',
  infoBg: '#EAF4FA',
  buttonBg: '#123D43',
  buttonText: '#FFFFFF',
};

export const DARK_THEME: ThemePalette = {
  background: '#101F25',
  secondaryBg: '#14282E',
  surface: '#193138',
  surfaceLight: '#203A41',
  surfaceElevated: '#203A41',
  border: '#315057',
  borderSubtle: '#243D43',
  borderActive: '#53D6D0',
  text: '#EDF7F5',
  textSecondary: '#B4CAC7',
  textMuted: '#91AAA7',
  primary: '#53D6D0',
  primaryDeep: '#124F52',
  accent: '#53D6D0',
  accentSoft: '#285A5B',
  headerBg: '#0B1B20',
  tabBarBg: '#0B1B20',
  tabActiveBg: '#203A41',
  tabActiveTint: '#53D6D0',
  tabInactiveTint: '#91AAA7',
  success: '#50C7A1',
  successBg: '#15342E',
  warning: '#E5B16A',
  warningBg: '#33291A',
  danger: '#F08080',
  dangerBg: '#3A1F23',
  info: '#72BCE0',
  infoBg: '#17303D',
  buttonBg: '#168B89',
  buttonText: '#FFFFFF',
};

export const COLORS = {
  // Brand colors (StudyNest Arctic Lagoon)
  primary: '#168B89',
  primaryDark: '#123D43',
  primaryLight: '#53D6D0',
  accentSoft: '#D8F0EC',
  accentPink: '#38B9B1',

  // Theme palettes
  dark: DARK_THEME,
  light: LIGHT_THEME,

  // Statuses
  success: '#16866B',
  successBg: 'rgba(22, 134, 107, 0.14)',
  warning: '#B77932',
  warningBg: 'rgba(183, 121, 50, 0.14)',
  danger: '#C65353',
  dangerBg: 'rgba(198, 83, 83, 0.14)',
  info: '#327CA6',
  infoBg: 'rgba(50, 124, 166, 0.14)',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const BORDER_RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  round: 9999,
};
