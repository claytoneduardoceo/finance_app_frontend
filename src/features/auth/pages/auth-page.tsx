import { ChartNoAxesCombined } from 'lucide-react'
import { AuthForm } from '@/features/auth/components/auth-form'

type AuthPageProps = {
  initialError?: string | null
}

export function AuthPage({ initialError }: AuthPageProps) {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-5 py-10 text-foreground">
      <section className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground">
            <ChartNoAxesCombined size={21} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight">Finances Evolution</span>
        </div>

        <p className="mb-2 text-sm font-medium text-primary">Seu espaço financeiro</p>
        <h1 className="text-2xl font-semibold tracking-tight">Organize suas finanças com clareza.</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Entre na sua conta ou crie uma nova para continuar.
        </p>

        <AuthForm initialError={initialError} />
      </section>
    </main>
  )
}
