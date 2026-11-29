import { Button } from '@/components/ui/button'
import { useTheme } from '@/features/theme/use-theme'

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  return (
    <div role="group" aria-label="Tema visual" className="flex items-center gap-1 rounded-lg bg-muted/70 p-1">
      <Button
        type="button"
        size="sm"
        variant={theme === 'arctic' ? 'default' : 'ghost'}
        aria-label="Arctic Fintech"
        aria-pressed={theme === 'arctic'}
        className="px-2.5 text-xs sm:text-sm"
        onClick={() => setTheme('arctic')}
      >
        <span className="sm:hidden">Arctic</span>
        <span className="hidden sm:inline">Arctic Fintech</span>
      </Button>
      <Button
        type="button"
        size="sm"
        variant={theme === 'midnight' ? 'default' : 'ghost'}
        aria-label="Midnight Cyan"
        aria-pressed={theme === 'midnight'}
        className="px-2.5 text-xs sm:text-sm"
        onClick={() => setTheme('midnight')}
      >
        <span className="sm:hidden">Midnight</span>
        <span className="hidden sm:inline">Midnight Cyan</span>
      </Button>
    </div>
  )
}
