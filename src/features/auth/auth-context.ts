import { createContext } from 'react'

export type AuthUser = {
  id: string
  email: string | null
  displayName: string | null
}

export type AuthContextValue = {
  user: AuthUser | null
  isLoading: boolean
  authError: string | null
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
