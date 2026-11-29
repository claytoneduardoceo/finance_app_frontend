import { AuthPage } from '@/features/auth/pages/auth-page'
import { useAuth } from '@/features/auth/use-auth'
import { DashboardPage } from '@/features/dashboard/pages/dashboard-page'

function App() {
  const { user, isLoading, authError, signOut } = useAuth()

  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-foreground">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando sessão...
        </p>
      </main>
    )
  }

  if (!user) {
    return <AuthPage initialError={authError} />
  }

  return <DashboardPage user={user} signOut={signOut} />
}

export default App
