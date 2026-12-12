import { createSupabaseClient } from '@/lib/supabase/client'

type Credentials = {
  email: string
  password: string
}

type Registration = Credentials & {
  displayName: string
  startMonth: string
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
  startMonth,
  email,
  password,
}: Registration): Promise<boolean> {
  const { data, error } = await createSupabaseClient().auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName,
        financial_tracking_start_month: `${startMonth}-01`,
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
