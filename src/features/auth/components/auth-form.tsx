import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  authFormSchema,
  type AuthFormValues,
} from '@/features/auth/auth-form-schema'
import { signInWithEmail, signUpWithEmail } from '@/features/auth/auth-service'

type AuthFormProps = {
  initialError?: string | null
}

type Feedback = {
  kind: 'error' | 'success'
  message: string
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}

export function AuthForm({ initialError }: AuthFormProps) {
  const [feedback, setFeedback] = useState<Feedback | null>(() =>
    initialError ? { kind: 'error', message: initialError } : null,
  )
  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authFormSchema),
    defaultValues: {
      mode: 'sign-in',
      email: '',
      password: '',
    },
  })
  const mode = useWatch({ control: form.control, name: 'mode' })
  const isSignUp = mode === 'sign-up'
  const emailError = form.formState.errors.email?.message
  const passwordError = form.formState.errors.password?.message
  const displayNameError =
    'displayName' in form.formState.errors
      ? form.formState.errors.displayName?.message
      : undefined

  async function onSubmit(values: AuthFormValues) {
    setFeedback(null)

    try {
      if (values.mode === 'sign-in') {
        await signInWithEmail({
          email: values.email,
          password: values.password,
        })
        return
      }

      const hasSession = await signUpWithEmail({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
      })

      if (!hasSession) {
        setFeedback({
          kind: 'success',
          message: 'Conta criada. Confira seu email para confirmar o acesso.',
        })
      }
    } catch (error) {
      setFeedback({ kind: 'error', message: getErrorMessage(error) })
    }
  }

  function toggleMode() {
    setFeedback(null)

    if (isSignUp) {
      form.reset({ mode: 'sign-in', email: '', password: '' })
      return
    }

    form.reset({ mode: 'sign-up', displayName: '', email: '', password: '' })
  }

  return (
    <form className="mt-7 space-y-5" noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <input type="hidden" {...form.register('mode')} />

      {isSignUp && (
        <label className="block space-y-2 text-sm font-medium" htmlFor="displayName">
          <span>Nome completo</span>
          <Input
            id="displayName"
            autoComplete="name"
            aria-invalid={Boolean(displayNameError)}
            aria-describedby={displayNameError ? 'displayName-error' : undefined}
            {...form.register('displayName')}
          />
          {displayNameError && (
            <span id="displayName-error" className="block text-xs font-normal text-red-600">
              {displayNameError}
            </span>
          )}
        </label>
      )}

      <label className="block space-y-2 text-sm font-medium" htmlFor="email">
        <span>Email</span>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'email-error' : undefined}
          {...form.register('email')}
        />
        {emailError && (
          <span id="email-error" className="block text-xs font-normal text-red-600">
            {emailError}
          </span>
        )}
      </label>

      <label className="block space-y-2 text-sm font-medium" htmlFor="password">
        <span>Senha</span>
        <Input
          id="password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordError ? 'password-error' : 'password-help'}
          {...form.register('password')}
        />
        {passwordError ? (
          <span id="password-error" className="block text-xs font-normal text-red-600">
            {passwordError}
          </span>
        ) : (
          <span id="password-help" className="block text-xs font-normal text-muted-foreground">
            Use pelo menos 8 caracteres.
          </span>
        )}
      </label>

      {feedback && (
        <p
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm ${
            feedback.kind === 'error'
              ? 'text-red-600 dark:text-red-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {feedback.message}
        </p>
      )}

      <Button className="w-full" type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting
          ? 'Aguarde...'
          : isSignUp
            ? 'Criar conta'
            : 'Entrar'}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? 'Já tem uma conta?' : 'Ainda não tem uma conta?'}{' '}
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={toggleMode}
          disabled={form.formState.isSubmitting}
        >
          {isSignUp ? 'Entrar' : 'Criar uma conta'}
        </Button>
      </p>
    </form>
  )
}
