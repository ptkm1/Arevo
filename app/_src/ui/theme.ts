export const palette = {
  primary: '#1E3A8A',
  primaryDark: '#162a63',
  accent: '#2563EB',
  textStrong: '#111827',
  text: '#374151',
  textMuted: '#6B7280',
  bg: '#FFFFFF',
  bgSoft: '#F9FAFB',
  bgMuted: '#F3F4F6',
  stroke: '#E5E7EB',
  strokeMuted: '#E0E0E0',
  danger: '#DC2626',
  warning: '#F59E0B',
  success: '#10B981',
  info: '#3B82F6',
};

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const spacing = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const typography = {
  titleXL: 30,
  titleL: 28,
  titleM: 24,
  bodyL: 16,
  bodyM: 15,
  bodyS: 14,
  bodyXS: 13,
};

export const shadows = {
  soft: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
};

export const gradients = {
  hero: ['#0ea5e9', '#1E3A8A'],
};

export const theme = {
  light: {
    colors: {
      primary: palette.primary,
      accent: palette.accent,
      textStrong: palette.textStrong,
      text: palette.text,
      textMuted: palette.textMuted,
      bg: palette.bg,
      bgSoft: palette.bgSoft,
      bgMuted: palette.bgMuted,
      stroke: palette.stroke,
      strokeMuted: palette.strokeMuted,
      danger: palette.danger,
      success: palette.success,
      warning: palette.warning,
      info: palette.info,
    },
    radii,
    spacing,
    typography,
    shadows,
    gradients,
  },
};

export type AppTheme = typeof theme.light;
