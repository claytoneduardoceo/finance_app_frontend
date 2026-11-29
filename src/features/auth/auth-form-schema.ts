import { z } from 'zod'

const credentialsSchema = {
  email: z.string().trim().email('Informe um email válido.'),
  password: z
    .string()
    .min(8, 'A senha deve ter pelo menos 8 caracteres.')
    .max(72, 'A senha deve ter no máximo 72 caracteres.'),
}

export const authFormSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('sign-in'),
    ...credentialsSchema,
  }),
  z.object({
    mode: z.literal('sign-up'),
    displayName: z
      .string()
      .trim()
      .min(2, 'Informe seu nome completo.')
      .max(100, 'O nome deve ter no máximo 100 caracteres.'),
    ...credentialsSchema,
  }),
])

export type AuthFormValues = z.infer<typeof authFormSchema>
