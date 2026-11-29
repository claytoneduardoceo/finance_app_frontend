import { useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import {
  ThemeContext,
  type ColorMode,
  type ThemeName,
} from './theme-context'

const themeStorageKey = 'finances-evolution-theme'
const colorModeStorageKey = 'finances-evolution-color-mode'

function getStoredTheme(): ThemeName {
  return window.localStorage.getItem(themeStorageKey) === 'midnight' ? 'midnight' : 'arctic'
}

function getStoredColorMode(): ColorMode {
  const storedMode = window.localStorage.getItem(colorModeStorageKey)
  return storedMode === 'light' || storedMode === 'dark' ? storedMode : 'system'
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setTheme] = useState<ThemeName>(getStoredTheme)
  const [colorMode, setColorMode] = useState<ColorMode>(getStoredColorMode)

  useEffect(() => {
    const root = document.documentElement
    const colorScheme =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

    function syncTheme() {
      root.dataset.theme = theme
      root.dataset.colorMode = colorMode
      root.dataset.effectiveColorScheme =
        colorMode === 'system'
          ? colorScheme?.matches
            ? 'dark'
            : 'light'
          : colorMode
      const background = window.getComputedStyle(root).getPropertyValue('--app-background').trim()

      if (background) {
        themeColorMeta?.setAttribute('content', background)
      }
    }

    syncTheme()
    colorScheme?.addEventListener('change', syncTheme)
    window.localStorage.setItem(colorModeStorageKey, colorMode)
    window.localStorage.setItem(themeStorageKey, theme)

    return () => colorScheme?.removeEventListener('change', syncTheme)
  }, [colorMode, theme])

  const value = useMemo(
    () => ({ theme, setTheme, colorMode, setColorMode }),
    [colorMode, theme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
