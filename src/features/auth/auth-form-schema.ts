import { z } from 'zod'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'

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
    startMonth: z.string()
      .regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/, 'Informe o mês inicial.')
      .refine((value) => value <= getTodayLocalDate().slice(0, 7), 'O mês inicial não pode estar no futuro.'),
    ...credentialsSchema,
  }),
])

export type AuthFormValues = z.infer<typeof authFormSchema>
