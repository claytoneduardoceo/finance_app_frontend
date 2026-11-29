import { createSupabaseClient } from '@/lib/supabase/client'
import type { ColorMode, ThemeName } from '@/features/theme/theme-context'
import type { Json } from '@/lib/supabase/database.types'

export type UserPreferences = {
  theme: ThemeName
  colorMode: ColorMode
}

function isThemeName(value: string): value is ThemeName {
  return value === 'arctic' || value === 'midnight'
}

function isColorMode(value: string): value is ColorMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

function isJsonObject(value: Json): value is { [key: string]: Json | undefined } {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function toUserPreferences(value: Json): UserPreferences {
  if (!isJsonObject(value)) {
    throw new Error('As preferências salvas para esta conta são inválidas.')
  }

  const appearance = value.appearance
  if (appearance !== undefined && !isJsonObject(appearance)) {
    throw new Error('As preferências de aparência salvas para esta conta são inválidas.')
  }

  const theme = appearance?.theme === undefined ? 'arctic' : appearance.theme
  const colorMode =
    appearance?.colorMode === undefined ? 'system' : appearance.colorMode

  if (
    typeof theme !== 'string' ||
    !isThemeName(theme) ||
    typeof colorMode !== 'string' ||
    !isColorMode(colorMode)
  ) {
    throw new Error('As preferências de aparência salvas para esta conta são inválidas.')
  }

  return {
    theme,
    colorMode,
  }
}

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const { data, error } = await createSupabaseClient()
    .from('profiles')
    .select('preferences')
    .eq('id', userId)
    .single()

  if (error) {
    throw error
  }

  return toUserPreferences(data.preferences)
}

export async function saveUserPreferences(
  preferences: UserPreferences,
): Promise<UserPreferences> {
  const { data, error } = await createSupabaseClient().rpc(
    'update_profile_appearance',
    {
      p_theme: preferences.theme,
      p_color_mode: preferences.colorMode,
    },
  )

  if (error) {
    throw error
  }

  return toUserPreferences(data)
}
