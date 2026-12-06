import { useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import {
  MantineProvider,
  createTheme,
  type CSSVariablesResolver,
} from '@mantine/core'
import {
  ThemeContext,
  isThemeName,
  type ColorMode,
  type ThemeName,
} from './theme-context'

const themeStorageKey = 'finances-evolution-theme'
const colorModeStorageKey = 'finances-evolution-color-mode'

type PaletteShade = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

const themePalettes: Record<
  ThemeName,
  {
    brand: [string, string, string, string, string, string, string, string, string, string]
    danger: [string, string, string, string, string, string, string, string, string, string]
    primaryShade: { light: PaletteShade; dark: PaletteShade }
  }
> = {
  arctic: {
    brand: [
      '#e6f4f6',
      '#d2edf0',
      '#b0e1e7',
      '#83d2dd',
      '#63d3df',
      '#28a8bb',
      '#087e96',
      '#06677c',
      '#045165',
      '#033d4f',
    ],
    danger: [
      '#fff0f3',
      '#ffdee5',
      '#ffc0cd',
      '#ff9fb2',
      '#ff8095',
      '#d94a6b',
      '#b42348',
      '#941d3c',
      '#721730',
      '#541124',
    ],
    primaryShade: { light: 6, dark: 4 },
  },
  midnight: {
    brand: [
      '#f5f7f8',
      '#e9eef1',
      '#d8e0e5',
      '#c1cdd4',
      '#a3b2bb',
      '#8597a2',
      '#687c88',
      '#536773',
      '#3c4e58',
      '#283840',
    ],
    danger: [
      '#fff0f3',
      '#ffdee5',
      '#ffc0cd',
      '#ff9fb2',
      '#ff8095',
      '#d94a6b',
      '#b42348',
      '#941d3c',
      '#721730',
      '#541124',
    ],
    primaryShade: { light: 7, dark: 7 },
  },
  'arctic-balance': {
    brand: [
      '#edf4f6',
      '#e0ebee',
      '#cbdfe3',
      '#adcdd2',
      '#82b5bd',
      '#5d9ba6',
      '#347c89',
      '#2c6672',
      '#244f59',
      '#1d3d45',
    ],
    danger: [
      '#fff0f3',
      '#ffdee5',
      '#ffc0cd',
      '#ff9fb2',
      '#ff8095',
      '#d94a6b',
      '#b42348',
      '#941d3c',
      '#721730',
      '#541124',
    ],
    primaryShade: { light: 6, dark: 4 },
  },
  evergreen: {
    brand: [
      '#e8f6f0',
      '#d5eee3',
      '#b6dfcf',
      '#91ceb5',
      '#69b99a',
      '#419c7e',
      '#267a63',
      '#1e644f',
      '#174f3f',
      '#113b30',
    ],
    danger: [
      '#fff0f3',
      '#ffdee5',
      '#ffc0cd',
      '#ff9fb2',
      '#ff8095',
      '#d94a6b',
      '#b42348',
      '#941d3c',
      '#721730',
      '#541124',
    ],
    primaryShade: { light: 6, dark: 4 },
  },
  copper: {
    brand: [
      '#fbf0eb',
      '#f5ded5',
      '#e9c2b2',
      '#dca18e',
      '#ca7e70',
      '#ad5e5c',
      '#8c454d',
      '#713845',
      '#582d3b',
      '#432231',
    ],
    danger: [
      '#fff0f3',
      '#ffdee5',
      '#ffc0cd',
      '#ff9fb2',
      '#ff7098',
      '#d94a75',
      '#b4234a',
      '#941d3e',
      '#721730',
      '#541124',
    ],
    primaryShade: { light: 6, dark: 4 },
  },
}

const mantineCssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--mantine-color-body': 'var(--app-background)',
    '--mantine-color-text': 'var(--app-foreground)',
    '--mantine-color-dimmed': 'var(--app-muted-foreground)',
    '--mantine-color-default': 'var(--app-card)',
    '--mantine-color-default-hover': 'var(--app-muted)',
    '--mantine-color-default-border': 'var(--app-border)',
    '--mantine-color-placeholder': 'var(--app-muted-foreground)',
    '--mantine-color-anchor': 'var(--app-primary)',
  },
  light: {},
  dark: {},
})

function getStoredTheme(): ThemeName {
  const storedTheme = window.localStorage.getItem(themeStorageKey)
  return storedTheme && isThemeName(storedTheme) ? storedTheme : 'arctic'
}

function getStoredColorMode(): ColorMode {
  const storedMode = window.localStorage.getItem(colorModeStorageKey)
  return storedMode === 'light' || storedMode === 'dark' ? storedMode : 'system'
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [theme, setTheme] = useState<ThemeName>(getStoredTheme)
  const [colorMode, setColorMode] = useState<ColorMode>(getStoredColorMode)
  const [systemColorScheme, setSystemColorScheme] = useState<'light' | 'dark'>(
    () =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light',
  )

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return
    }

    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)')
    const updateSystemColorScheme = () =>
      setSystemColorScheme(colorScheme.matches ? 'dark' : 'light')

    colorScheme.addEventListener('change', updateSystemColorScheme)
    return () =>
      colorScheme.removeEventListener('change', updateSystemColorScheme)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const colorScheme =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    const themeColorMeta =
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')

    function syncTheme() {
      root.dataset.theme = theme
      root.dataset.colorMode = colorMode
      root.dataset.effectiveColorScheme =
        colorMode === 'system'
          ? colorScheme?.matches
            ? 'dark'
            : 'light'
          : colorMode
      const background = window
        .getComputedStyle(root)
        .getPropertyValue('--app-background')
        .trim()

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
  const mantineTheme = useMemo(() => {
    const palette = themePalettes[theme]
    return createTheme({
      primaryColor: 'brand',
      primaryShade: palette.primaryShade,
      colors: {
        brand: palette.brand,
        danger: palette.danger,
      },
      defaultRadius: 'sm',
      fontFamily:
        'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      headings: {
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      },
      cursorType: 'pointer',
      respectReducedMotion: true,
    })
  }, [theme])
  const effectiveColorScheme =
    colorMode === 'system' ? systemColorScheme : colorMode

  return (
    <ThemeContext.Provider value={value}>
      <MantineProvider
        theme={mantineTheme}
        cssVariablesResolver={mantineCssVariablesResolver}
        forceColorScheme={effectiveColorScheme}
      >
        {children}
      </MantineProvider>
    </ThemeContext.Provider>
  )
}
