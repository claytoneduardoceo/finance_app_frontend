import { useState } from 'react'
import { Cable, Palette } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { SupabaseConnectionStatus } from '@/features/system-status/components/supabase-connection-status'
import { useTheme } from '@/features/theme/use-theme'
import type { ColorMode, ThemeName } from '@/features/theme/theme-context'
import type { UserPreferencesQuery } from '@/features/settings/hooks/use-user-preferences'
import type { UserPreferences } from '@/features/settings/settings-service'

type SettingsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  preferences: UserPreferencesQuery
}

type SettingsTab = 'theme' | 'connection'

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Não foi possível carregar as preferências.'
}

function isColorMode(value: string): value is ColorMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

function ThemePreview({ theme }: { theme: ThemeName }) {
  return (
    <div
      aria-hidden="true"
      className="theme-preview flex h-16 gap-1 overflow-hidden rounded-md p-1"
      data-palette={theme}
    >
      <div className="theme-preview__sidebar w-1/4 rounded-sm" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="theme-preview__header h-2 rounded-sm" />
        <div className="grid grid-cols-2 gap-1">
          <div className="theme-preview__card h-11 rounded-sm" />
          <div className="theme-preview__accent h-11 rounded-sm" />
        </div>
      </div>
    </div>
  )
}

function ThemeCard({
  theme,
  selected,
  disabled,
  onSelect,
}: {
  theme: ThemeName
  selected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const name = theme === 'arctic' ? 'Arctic Fintech' : 'Midnight Cyan'
  const description =
    theme === 'arctic'
      ? 'Visual clean em tons de branco, azul-gelo e azul-marinho.'
      : 'Azul profundo, ciano vibrante e detalhes em roxo.'

  return (
    <Button
      type="button"
      variant="ghost"
      aria-pressed={selected}
      disabled={disabled}
      className={`h-auto w-full flex-col items-stretch gap-3 whitespace-normal rounded-lg p-3 text-left ${
        selected
          ? 'bg-primary/10 ring-2 ring-primary/60'
          : 'bg-muted/50 hover:bg-muted'
      }`}
      onClick={onSelect}
    >
      <ThemePreview theme={theme} />
      <span className="block">
        <span className="block text-sm font-medium text-foreground">{name}</span>
        <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">
          {description}
        </span>
      </span>
    </Button>
  )
}

export function SettingsDialog({
  open,
  onOpenChange,
  preferences,
}: SettingsDialogProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('theme')
  const [saveError, setSaveError] = useState<string | null>(null)
  const { theme, setTheme, colorMode, setColorMode } = useTheme()
  const savedPreferences = preferences.data

  async function save(nextPreferences: UserPreferences) {
    if (!savedPreferences || preferences.isSaving) {
      return
    }

    const previousPreferences = savedPreferences
    setSaveError(null)
    setTheme(nextPreferences.theme)
    setColorMode(nextPreferences.colorMode)

    try {
      const saved = await preferences.savePreferences(nextPreferences)
      setTheme(saved.theme)
      setColorMode(saved.colorMode)
    } catch (error) {
      setTheme(previousPreferences.theme)
      setColorMode(previousPreferences.colorMode)
      setSaveError(getErrorMessage(error))
    }
  }

  function updateTheme(nextTheme: ThemeName) {
    if (savedPreferences && savedPreferences.theme !== nextTheme) {
      void save({ ...savedPreferences, theme: nextTheme })
    }
  }

  function updateColorMode(value: string) {
    if (
      savedPreferences &&
      isColorMode(value) &&
      savedPreferences.colorMode !== value
    ) {
      void save({ ...savedPreferences, colorMode: value })
    }
  }

  return (
    <Dialog
      open={open}
      title="Configurações"
      onOpenChange={onOpenChange}
      className="flex h-[min(42rem,calc(100dvh-2rem))] max-w-4xl flex-col overflow-hidden"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:gap-6">
        <nav
          aria-label="Seções de configurações"
          className="flex shrink-0 gap-1 rounded-md bg-muted/40 p-1 sm:w-40 sm:flex-col sm:gap-2 sm:self-start sm:p-2"
        >
          <Button
            type="button"
            aria-current={activeTab === 'theme' ? 'page' : undefined}
            aria-controls="settings-panel"
            variant="ghost"
            className={`h-auto min-h-10 flex-1 justify-start px-3 sm:flex-none ${
              activeTab === 'theme'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveTab('theme')}
          >
            <Palette size={16} aria-hidden="true" />
            Tema
          </Button>
          <Button
            type="button"
            aria-current={activeTab === 'connection' ? 'page' : undefined}
            aria-controls="settings-panel"
            variant="ghost"
            className={`h-auto min-h-10 flex-1 justify-start px-3 sm:flex-none ${
              activeTab === 'connection'
                ? 'bg-card text-primary shadow-sm hover:bg-card'
                : 'text-muted-foreground'
            }`}
            onClick={() => setActiveTab('connection')}
          >
            <Cable size={16} aria-hidden="true" />
            Conexão
          </Button>
        </nav>

        <section
          id="settings-panel"
          aria-label={activeTab === 'theme' ? 'Tema' : 'Conexão'}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto"
        >
          {activeTab === 'connection' ? (
            <SupabaseConnectionStatus />
          ) : preferences.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando preferências...
            </p>
          ) : preferences.isError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(preferences.error)}
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void preferences.refetch()}
              >
                Tentar novamente
              </Button>
            </div>
          ) : savedPreferences ? (
            <div className="space-y-6">
              <div className="max-w-sm space-y-2">
                <label
                  id="color-mode-label"
                  htmlFor="color-mode"
                  className="text-sm font-medium"
                >
                  Modo de cor
                </label>
                <Select
                  id="color-mode"
                  value={colorMode}
                  disabled={preferences.isSaving}
                  aria-labelledby="color-mode-label"
                  options={[
                    { value: 'system', label: 'Usar Sistema' },
                    { value: 'light', label: 'Claro' },
                    { value: 'dark', label: 'Escuro' },
                  ]}
                  onValueChange={updateColorMode}
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Paleta de cores</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ThemeCard
                    theme="arctic"
                    selected={theme === 'arctic'}
                    disabled={preferences.isSaving}
                    onSelect={() => updateTheme('arctic')}
                  />
                  <ThemeCard
                    theme="midnight"
                    selected={theme === 'midnight'}
                    disabled={preferences.isSaving}
                    onSelect={() => updateTheme('midnight')}
                  />
                </div>
              </div>

              {preferences.isSaving && (
                <p role="status" className="text-sm text-muted-foreground">
                  Salvando preferências...
                </p>
              )}
              {saveError && (
                <p role="alert" className="text-sm text-destructive">
                  Não foi possível salvar: {saveError}
                </p>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </Dialog>
  )
}
