import { useState } from 'react'
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  CircleHelp,
  LayoutDashboard,
  LogOut,
  Settings2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SupabaseConnectionStatus } from '@/features/system-status/components/supabase-connection-status'
import type { AuthUser } from '@/features/auth/auth-context'

const navigation = [
  { label: 'Visão geral', icon: LayoutDashboard, active: true },
  { label: 'Relatórios', icon: ChartNoAxesCombined, active: false },
]

type DashboardPageProps = {
  user: AuthUser
  signOut: () => Promise<void>
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.'
}

export function DashboardPage({ user, signOut }: DashboardPageProps) {
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)

  async function handleSignOut() {
    setSignOutError(null)
    setIsSigningOut(true)

    try {
      await signOut()
    } catch (error) {
      setSignOutError(getErrorMessage(error))
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-card px-5 py-7 lg:flex lg:flex-col">
        <a href="/" className="flex items-center gap-3" aria-label="Finances Evolution — início">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ChartNoAxesCombined size={21} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight">Finances Evolution</span>
        </a>

        <p className="mb-3 mt-10 px-3 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Workspace
        </p>
        <nav aria-label="Navegação principal" className="space-y-1">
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

        <div className="mt-auto space-y-1">
          <a href="#" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <Settings2 size={18} aria-hidden="true" />
            Configurações
          </a>
          <a href="#" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
            <CircleHelp size={18} aria-hidden="true" />
            Ajuda
          </a>
        </div>
      </aside>

      <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 lg:ml-64 lg:px-10 lg:py-10">
        <header className="mb-8 flex items-center justify-between border-b border-border pb-5 lg:mb-10">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ChartNoAxesCombined size={19} aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">Finances Evolution</span>
          </div>
          <p className="hidden max-w-xs truncate text-sm text-muted-foreground lg:block">
            {user.displayName || user.email || 'Workspace pessoal'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleSignOut()}
            disabled={isSigningOut}
          >
            <LogOut size={16} aria-hidden="true" />
            {isSigningOut ? 'Saindo...' : 'Sair'}
          </Button>
        </header>

        {signOutError && (
          <p role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">
            {signOutError}
          </p>
        )}

        <SupabaseConnectionStatus />

        <section aria-labelledby="welcome-title" className="mx-auto max-w-3xl py-10 text-center sm:py-16">
          <span className="mx-auto mb-6 grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <ChartNoAxesCombined size={27} aria-hidden="true" />
          </span>
          <p className="mb-3 text-sm font-medium text-primary">Seu espaço financeiro</p>
          <h1 id="welcome-title" className="text-balance text-3xl font-semibold tracking-tight sm:text-5xl">
            Sua vida financeira, em evolução.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty leading-7 text-muted-foreground">
            A base do seu workspace está pronta. Em breve, este espaço poderá reunir seus dados e
            apresentar uma visão clara em um só lugar.
          </p>

          <div className="mx-auto mt-12 grid max-w-2xl gap-4 text-left sm:grid-cols-3">
            {['Receitas', 'Despesas', 'Saldo'].map((label) => (
              <article key={label} className="rounded-xl border border-border bg-card p-5 shadow-sm">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-4 text-2xl font-semibold tracking-tight text-muted-foreground/50">—</p>
                <p className="mt-1 text-xs text-muted-foreground">Aguardando configuração</p>
              </article>
            ))}
          </div>

          <div className="mx-auto mt-6 flex max-w-2xl items-center justify-between gap-4 rounded-xl border border-dashed border-border bg-card/60 p-5 text-left">
            <div>
              <p className="text-sm font-medium">Sua base está pronta para evoluir</p>
              <p className="mt-1 text-sm text-muted-foreground">
                O workspace está preparado para receber suas próximas funcionalidades.
              </p>
            </div>
            <ArrowUpRight size={18} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
        </section>
      </main>
    </div>
  )
}
