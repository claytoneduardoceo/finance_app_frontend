import { AuthForm } from '@/features/auth/components/auth-form'

type AuthPageProps = {
  initialError?: string | null
}

export function AuthPage({ initialError }: AuthPageProps) {
  return (
    <main className="auth-backdrop grid min-h-screen place-items-center bg-background px-5 py-10 pt-24 text-foreground sm:pt-28">
      <section className="w-full max-w-sm rounded-lg bg-card p-5 shadow-card sm:p-7">
        <AuthForm initialError={initialError} />
      </section>
    </main>
  )
}
