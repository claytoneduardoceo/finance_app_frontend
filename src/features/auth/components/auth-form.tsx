import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import {
  authFormSchema,
  type AuthFormValues,
} from '@/features/auth/auth-form-schema'
import { signInWithEmail, signUpWithEmail } from '@/features/auth/auth-service'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'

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
        startMonth: values.startMonth,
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

    form.reset({ mode: 'sign-up', displayName: '', email: '', password: '', startMonth: getTodayLocalDate().slice(0, 7) })
  }

  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <input type="hidden" {...form.register('mode')} />

      <header className="space-y-4 pb-1 text-center">
        <h1 className="text-xl font-semibold tracking-tight">
          {isSignUp ? 'Criar conta' : 'Entrar'}
        </h1>
        <div aria-hidden="true" className="h-px w-full bg-border/50" />
      </header>

      {isSignUp && (
        <FormField id="displayName" label="Nome completo" error={displayNameError}>
          <Input
            id="displayName"
            placeholder="Seu nome"
            aria-invalid={Boolean(displayNameError)}
            aria-describedby={displayNameError ? 'displayName-error' : undefined}
            {...form.register('displayName')}
          />
        </FormField>
      )}

      {isSignUp && (
        <FormField id="startMonth" label="Mês inicial do controle" error={'startMonth' in form.formState.errors ? form.formState.errors.startMonth?.message : undefined}>
          <Input id="startMonth" type="month" leftSection={null} max={getTodayLocalDate().slice(0, 7)} {...form.register('startMonth')} />
        </FormField>
      )}

      <FormField id="email" label="Email" error={emailError}>
        <Input
          id="email"
          type="email"
          placeholder="voce@email.com"
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'email-error' : undefined}
          {...form.register('email')}
        />
      </FormField>

      <FormField id="password" label="Senha" error={passwordError}>
        <PasswordInput
          key={mode}
          id="password"
          placeholder="Sua senha"
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordError ? 'password-error' : undefined}
          {...form.register('password')}
        />
      </FormField>

      {feedback && (
        <p
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`text-sm ${
            feedback.kind === 'error' ? 'text-destructive' : 'text-income'
          }`}
        >
          {feedback.message}
        </p>
      )}

      <Button
        className="w-full"
        type="submit"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting
          ? 'Aguarde...'
          : isSignUp
            ? 'Criar conta'
            : 'Entrar'}
      </Button>

      <p className="pt-1 text-center text-sm text-muted-foreground">
        {isSignUp ? 'Já tem conta?' : 'Sem conta?'}{' '}
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          onClick={toggleMode}
          disabled={form.formState.isSubmitting}
        >
          {isSignUp ? 'Entrar' : 'Criar conta'}
        </Button>
      </p>
    </form>
  )
}
