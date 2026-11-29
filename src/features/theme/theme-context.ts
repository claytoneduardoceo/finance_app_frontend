import { createContext } from 'react'

export type ThemeName = 'arctic' | 'midnight'
export type ColorMode = 'system' | 'light' | 'dark'

export type ThemeContextValue = {
  theme: ThemeName
  setTheme: (theme: ThemeName) => void
  colorMode: ColorMode
  setColorMode: (colorMode: ColorMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)
