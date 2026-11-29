import { useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { ThemeContext, type ThemeName } from './theme-context'

const themeStorageKey = 'finances-evolution-theme'

function getStoredTheme(): ThemeName {
  return window.localStorage.getItem(themeStorageKey) === 'midnight' ? 'midnight' : 'arctic'
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setTheme] = useState<ThemeName>(getStoredTheme)

  useEffect(() => {
    const root = document.documentElement
    const colorScheme =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

    function syncTheme() {
      root.dataset.theme = theme
      const background = window.getComputedStyle(root).getPropertyValue('--app-background').trim()

      if (background) {
        themeColorMeta?.setAttribute('content', background)
      }
    }

    syncTheme()
    colorScheme?.addEventListener('change', syncTheme)
    window.localStorage.setItem(themeStorageKey, theme)

    return () => colorScheme?.removeEventListener('change', syncTheme)
  }, [theme])

  const value = useMemo(() => ({ theme, setTheme }), [theme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
