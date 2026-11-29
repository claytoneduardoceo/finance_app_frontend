import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { AuthContext, type AuthUser } from '@/features/auth/auth-context'
import { createSupabaseClient } from '@/lib/supabase/client'
import { signOutFromSupabase } from './auth-service'

function toAuthUser(user: User | null): AuthUser | null {
  if (!user) {
    return null
  }

  const displayName = user.user_metadata.display_name

  return {
    id: user.id,
    email: user.email ?? null,
    displayName: typeof displayName === 'string' ? displayName : null,
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Não foi possível carregar a sessão do usuário.'
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    let unsubscribe: (() => void) | undefined

    const initialize = async () => {
      try {
        const supabase = createSupabaseClient()
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          if (isMounted) {
            setUser(toAuthUser(session?.user ?? null))
            setAuthError(null)
            setIsLoading(false)
          }
        })

        unsubscribe = () => data.subscription.unsubscribe()

        const { data: sessionData, error } = await supabase.auth.getSession()
        if (!isMounted) {
          return
        }

        if (error) {
          setAuthError(error.message)
          return
        }

        setUser(toAuthUser(sessionData.session?.user ?? null))
      } catch (error) {
        if (isMounted) {
          setAuthError(getErrorMessage(error))
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    void Promise.resolve().then(initialize)

    return () => {
      isMounted = false
      unsubscribe?.()
    }
  }, [])

  const signOut = useCallback(() => signOutFromSupabase(), [])
  const value = useMemo(
    () => ({ user, isLoading, authError, signOut }),
    [user, isLoading, authError, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
