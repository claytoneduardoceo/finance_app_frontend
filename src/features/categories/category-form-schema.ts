import { z } from 'zod'
import { categoryIconNames } from '@/features/categories/category-icon-data'

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da categoria.').max(
    80,
    'O nome deve ter no máximo 80 caracteres.',
  ),
  category_type: z.enum(['expense', 'income']),
  icon: z.enum(categoryIconNames),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Escolha uma cor válida.')
    .transform((value) => value.toUpperCase()),
  sort_order: z.number().int().min(0, 'A ordem deve ser zero ou maior.'),
  is_active: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categoryFormSchema>
