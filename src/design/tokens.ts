/**
 * MyVerse Design Tokens — "Morning Light & Botanical Teal"
 * Matches Figma file "MyVerse Mobile v1" (02 — Design System & Tokens).
 */

export interface ColorTokens {
  bgCanvas: string;
  bgSurface: string;
  bgSubtle: string;
  bgSegmentTrack: string;
  bgBrandSoft: string;
  bgBrandBorder: string;
  bgAiSoft: string;
  bgAiPill: string;
  bgAiBorder: string;
  bgSuccessSoft: string;
  bgSuccessBorder: string;
  bgWarningSoft: string;
  bgWarningBorder: string;
  bgDangerSoft: string;
  bgDangerBorder: string;
  borderDefault: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textOnBrand: string;
  brandPrimary: string;
  brandPressed: string;
  brandHeroStart: string;
  brandHeroEnd: string;
  brandAi: string;
  brandAiStart: string;
  brandAiEnd: string;
  brandAiInk: string;
  statusSuccess: string;
  statusWarning: string;
  statusWarningInk: string;
  statusDanger: string;
  statusDangerInk: string;
}

export const lightColors: ColorTokens = {
  bgCanvas: '#FBF9F5',
  bgSurface: '#FFFFFF',
  bgSubtle: '#F4EFE7',
  bgSegmentTrack: '#EFEAE1',
  bgBrandSoft: '#E6F7F5',
  bgBrandBorder: '#99F6E4',
  bgAiSoft: '#FFF7ED',
  bgAiPill: '#FFEDD5',
  bgAiBorder: '#FED7AA',
  bgSuccessSoft: '#ECFDF5',
  bgSuccessBorder: '#A7F3D0',
  bgWarningSoft: '#FFFBEB',
  bgWarningBorder: '#FCD34D',
  bgDangerSoft: '#FEF2F2',
  bgDangerBorder: '#FECACA',
  borderDefault: '#ECE6DC',
  borderStrong: '#D6CFC3',
  textPrimary: '#1C1917',
  textSecondary: '#57534E',
  textTertiary: '#78716C',
  textOnBrand: '#FFFFFF',
  brandPrimary: '#0D9488',
  brandPressed: '#0F766E',
  brandHeroStart: '#0F766E',
  brandHeroEnd: '#10B981',
  brandAi: '#EA580C',
  brandAiStart: '#F97316',
  brandAiEnd: '#F59E0B',
  brandAiInk: '#7C2D12',
  statusSuccess: '#059669',
  statusWarning: '#D97706',
  statusWarningInk: '#92400E',
  statusDanger: '#DC2626',
  statusDangerInk: '#991B1B',
};

export const darkColors: ColorTokens = {
  bgCanvas: '#121615',
  bgSurface: '#1A201E',
  bgSubtle: '#232B28',
  bgSegmentTrack: '#232B28',
  bgBrandSoft: '#0C2E2B',
  bgBrandBorder: '#115E59',
  bgAiSoft: '#3A2112',
  bgAiPill: '#431407',
  bgAiBorder: '#9A3412',
  bgSuccessSoft: '#064E3B',
  bgSuccessBorder: '#047857',
  bgWarningSoft: '#451A03',
  bgWarningBorder: '#B45309',
  bgDangerSoft: '#450A0A',
  bgDangerBorder: '#B91C1C',
  borderDefault: '#2A3330',
  borderStrong: '#3B4743',
  textPrimary: '#F8FAF9',
  textSecondary: '#A8A29E',
  textTertiary: '#78716C',
  textOnBrand: '#0B1615',
  brandPrimary: '#2DD4BF',
  brandPressed: '#14B8A6',
  brandHeroStart: '#0F766E',
  brandHeroEnd: '#0D9488',
  brandAi: '#FB923C',
  brandAiStart: '#EA580C',
  brandAiEnd: '#F59E0B',
  brandAiInk: '#FED7AA',
  statusSuccess: '#34D399',
  statusWarning: '#FBBF24',
  statusWarningInk: '#FDE68A',
  statusDanger: '#FB7185',
  statusDangerInk: '#FECACA',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const fonts = {
  displayExtraBold: 'PlusJakartaSans_800ExtraBold',
  displayBold: 'PlusJakartaSans_700Bold',
  displaySemiBold: 'PlusJakartaSans_600SemiBold',
  bodyRegular: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const shadows = {
  card: {
    shadowColor: '#1C1917',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  aiPill: {
    shadowColor: '#F97316',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 6,
  },
} as const;
