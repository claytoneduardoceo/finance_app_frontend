import { AuthPage } from '@/features/auth/pages/auth-page'
import { useAuth } from '@/features/auth/use-auth'
import { DashboardPage } from '@/features/dashboard/pages/dashboard-page'
import { AppBrand } from '@/components/app-brand'

function App() {
  const { user, isLoading, authError, signOut } = useAuth()

  return (
    <>
      {(isLoading || !user) && <AppBrand userId={user?.id ?? null} />}
      {isLoading ? (
        <main className="grid min-h-screen place-items-center bg-background text-foreground">
          <p role="status" className="text-sm text-muted-foreground">
            Carregando sessão...
          </p>
        </main>
      ) : user ? (
        <DashboardPage user={user} signOut={signOut} />
      ) : (
        <AuthPage initialError={authError} />
      )}
    </>
  )
}

export default App
