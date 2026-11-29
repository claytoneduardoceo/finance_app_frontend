import { useEffect, useState } from 'react'
import { LayoutDashboard } from 'lucide-react'
import type { AuthUser } from '@/features/auth/auth-context'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { SettingsDialog } from '@/features/settings/components/settings-dialog'
import { useUserPreferences } from '@/features/settings/hooks/use-user-preferences'
import { useTheme } from '@/features/theme/use-theme'

const navigation = [
  { label: 'Visão geral', icon: LayoutDashboard, active: true },
]

type DashboardPageProps = {
  user: AuthUser
  signOut: () => Promise<void>
}

export function DashboardPage({ user, signOut }: DashboardPageProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const preferences = useUserPreferences(user.id)
  const { setTheme, setColorMode } = useTheme()

  useEffect(() => {
    if (preferences.data) {
      setTheme(preferences.data.theme)
      setColorMode(preferences.data.colorMode)
    }
  }, [preferences.data, setColorMode, setTheme])

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card px-5 py-7 lg:flex lg:flex-col">
        <nav aria-label="Navegação principal" className="mt-12 space-y-1">
          {navigation.map(({ label, icon: Icon, active }) => (
            <a
              key={label}
              href="#"
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <main className="mx-auto min-h-screen max-w-7xl px-5 sm:px-8 lg:ml-64 lg:px-10">
        <header className="flex justify-end py-5 sm:py-7">
          <ProfileMenu
            user={user}
            onOpenSettings={() => setIsSettingsOpen(true)}
            signOut={signOut}
          />
        </header>
      </main>

      <SettingsDialog
        open={isSettingsOpen}
        onOpenChange={setIsSettingsOpen}
        preferences={preferences}
      />
    </div>
  )
}
