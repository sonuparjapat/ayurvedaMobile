// src/constants/theme.ts
export const Colors = {
  forest: '#1a2e1e',
  moss: '#2d5a3d',
  sage: '#4a7c5e',
  mint: '#e8f5ee',
  cream: '#f7f4eb',
  gold: '#c9a84c',
  goldLight: '#f0e4bc',
  white: '#ffffff',
  dark: '#0d120d',
  darkCard: '#111711',
  textDim: 'rgba(26,46,30,0.55)',
  emerald: '#10b981',
  red: '#ef4444',
  amber: '#f59e0b',
} as const

export const Fonts = {
  bold: 'DMSans_700Bold',
  medium: 'DMSans_500Medium',
  regular: 'DMSans_400Regular',
  displayBold: 'CormorantGaramond_700Bold',
  displayRegular: 'CormorantGaramond_400Regular',
} as const

export const CATEGORY_THEMES = [
  { accent: '#0f3d2e', light: '#e8f5e9', ring: '#bbf7d0', grad: ['#0f3d2e', '#10b981'] as [string, string] },
  { accent: '#92400e', light: '#fffbeb', ring: '#fde68a', grad: ['#92400e', '#f59e0b'] as [string, string] },
  { accent: '#134e4a', light: '#f0fdfa', ring: '#99f6e4', grad: ['#134e4a', '#14b8a6'] as [string, string] },
  { accent: '#7c2d12', light: '#fff7ed', ring: '#fed7aa', grad: ['#7c2d12', '#f97316'] as [string, string] },
]