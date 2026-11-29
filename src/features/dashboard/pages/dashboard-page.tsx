import { useEffect, useState } from 'react'
import { LayoutDashboard } from 'lucide-react'
import type { AuthUser } from '@/features/auth/auth-context'
import { FinancialSettingsTrigger } from '@/features/dashboard/components/financial-settings-trigger'
import { ProfileMenu } from '@/features/dashboard/components/profile-menu'
import { FinancialSettingsDialog } from '@/features/financial-settings/components/financial-settings-dialog'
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
  const [isFinancialSettingsOpen, setIsFinancialSettingsOpen] = useState(false)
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
        <nav
          aria-label="Navegação principal"
          className="mt-12 flex flex-1 flex-col"
        >
          <div
            role="separator"
            aria-orientation="horizontal"
            className="mb-3 h-px bg-border"
          />
          <div className="space-y-1">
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
          </div>
          <div className="mt-auto">
            <div
              role="separator"
              aria-orientation="horizontal"
              className="mb-3 h-px bg-border"
            />
            <FinancialSettingsTrigger
              open={isFinancialSettingsOpen}
              onOpen={() => setIsFinancialSettingsOpen(true)}
            />
          </div>
        </nav>
      </aside>

      <main className="mx-auto min-h-screen max-w-7xl px-5 sm:px-8 lg:ml-64 lg:px-10">
        <header className="flex items-center justify-between pb-5 pt-16 sm:pt-20 lg:justify-end lg:py-7">
          <FinancialSettingsTrigger
            open={isFinancialSettingsOpen}
            className="w-auto lg:hidden"
            onOpen={() => setIsFinancialSettingsOpen(true)}
          />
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
      <FinancialSettingsDialog
        open={isFinancialSettingsOpen}
        userId={user.id}
        onOpenChange={setIsFinancialSettingsOpen}
      />
    </div>
  )
}
