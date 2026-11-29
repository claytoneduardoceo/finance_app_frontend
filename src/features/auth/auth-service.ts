import { createSupabaseClient } from '@/lib/supabase/client'

type Credentials = {
  email: string
  password: string
}

type Registration = Credentials & {
  displayName: string
}

export async function signInWithEmail({ email, password }: Credentials): Promise<void> {
  const { error } = await createSupabaseClient().auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    throw error
  }
}

export async function signUpWithEmail({
  displayName,
  email,
  password,
}: Registration): Promise<boolean> {
  const { data, error } = await createSupabaseClient().auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName,
      },
    },
  })

  if (error) {
    throw error
  }

  return data.session !== null
}

export async function signOutFromSupabase(): Promise<void> {
  const { error } = await createSupabaseClient().auth.signOut()

  if (error) {
    throw error
  }
}
