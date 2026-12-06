import { createContext } from 'react'

export const themeOptions = [
  {
    value: 'arctic',
    name: 'Arctic Fintech',
    description: 'Visual clean em tons de branco, azul-gelo e azul-marinho.',
  },
  {
    // Keep the stored key so existing Midnight Cyan preferences receive this replacement palette.
    value: 'midnight',
    name: 'Arctic Fintech Cinza',
    description: 'Superfícies cinza, texto grafite e detalhes em azul-petróleo suave.',
  },
  {
    value: 'arctic-balance',
    name: 'Arctic Fintech Equilíbrio',
    description: 'Equilíbrio elegante entre azul-gelo, cinza neutro e azul-petróleo.',
  },
  {
    value: 'evergreen',
    name: 'Evergreen Ledger',
    description: 'Verde-floresta, jade e superfícies suaves.',
  },
  {
    value: 'copper',
    name: 'Copper Horizon',
    description: 'Bordô, cobre e tons quentes de marfim.',
  },
] as const

export type ThemeName = (typeof themeOptions)[number]['value']
export type ColorMode = 'system' | 'light' | 'dark'

export function isThemeName(value: string): value is ThemeName {
  return themeOptions.some((option) => option.value === value)
}

export type ThemeContextValue = {
  theme: ThemeName
  setTheme: (theme: ThemeName) => void
  colorMode: ColorMode
  setColorMode: (colorMode: ColorMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
