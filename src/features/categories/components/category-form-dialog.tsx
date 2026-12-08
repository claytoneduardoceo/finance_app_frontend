import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { ColorInput } from '@/components/ui/color-input'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import { CategoryIconPicker } from '@/features/categories/components/category-icon-picker'
import {
  isCategoryIconName,
} from '@/features/categories/category-icon-data'
import {
  categoryFormSchema,
  type CategoryFormValues,
} from '@/features/categories/category-form-schema'
import type {
  Category,
  CategoryType,
} from '@/features/categories/category-service'

const categoryTypeOptions: SelectOption[] = [
  { value: 'expense', label: 'Despesa' },
  { value: 'income', label: 'Receita' },
]

type CategoryFormDialogProps = {
  open: boolean
  category: Category | null
  initialCategoryType: CategoryType
  nextSortOrderByType: Record<CategoryType, number>
  fixedCategoryType?: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: CategoryFormValues) => Promise<unknown>
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar a categoria.'
}

export function CategoryFormDialog({
  open,
  category,
  initialCategoryType,
  nextSortOrderByType,
  fixedCategoryType = false,
  isSaving,
  onOpenChange,
  onSave,
}: CategoryFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const categoryIcon =
    category && isCategoryIconName(category.icon) ? category.icon : 'Ellipsis'
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: category?.name ?? '',
      category_type: category?.category_type ?? initialCategoryType,
      icon: categoryIcon,
      color: category?.color ?? '#64748B',
      sort_order: category?.sort_order ?? nextSortOrderByType[initialCategoryType],
      is_active: category?.is_active ?? true,
    },
  })

  const categoryType = useWatch({
    control: form.control,
    name: 'category_type',
  })
  const icon = useWatch({ control: form.control, name: 'icon' })
  const color = useWatch({ control: form.control, name: 'color' })
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const nameError = form.formState.errors.name?.message
  const typeError = form.formState.errors.category_type?.message
  const iconError = form.formState.errors.icon?.message
  const colorError = form.formState.errors.color?.message

  async function submit(values: CategoryFormValues) {
    setSaveError(null)

    try {
      await onSave(values)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  return (
    <Dialog
      open={open}
      title={category ? 'Editar categoria' : 'Nova categoria'}
      onOpenChange={onOpenChange}
      size="fit"
      contentClassName="flex min-h-0 flex-col overflow-hidden sm:flex-none"
    >
      <form
        className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-none"
        noValidate
        onSubmit={form.handleSubmit(submit)}
      >
        <FormField
          id="category-name"
          label="Nome"
          error={nameError}
          className="shrink-0"
        >
          <Input
            id="category-name"
            autoFocus
            maxLength={80}
            placeholder="Ex.: Moradia"
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'category-name-error' : undefined}
            {...form.register('name')}
          />
        </FormField>

        <div
          className={
            fixedCategoryType
              ? 'shrink-0'
              : 'grid shrink-0 gap-4 sm:grid-cols-2'
          }
        >
          {!fixedCategoryType && (
            <FormField id="category-type" label="Tipo" error={typeError}>
              <Select
                id="category-type"
                value={categoryType}
                options={categoryTypeOptions}
                aria-label="Tipo"
                aria-invalid={Boolean(typeError)}
                aria-describedby={
                  typeError ? 'category-type-error' : undefined
                }
                onValueChange={(value) => {
                  if (value === 'expense' || value === 'income') {
                    form.setValue('category_type', value, {
                      shouldDirty: true,
                      shouldValidate: true,
                    })
                    if (!form.getFieldState('sort_order').isDirty && !category) {
                      form.setValue('sort_order', nextSortOrderByType[value], {
                        shouldValidate: true,
                      })
                    }
                  }
                }}
              />
            </FormField>
          )}

          <FormField id="category-color" label="Cor" error={colorError}>
            <Controller
              control={form.control}
              name="color"
              render={({ field }) => (
                <ColorInput
                  id="category-color"
                  value={field.value}
                  onValueChange={field.onChange}
                  ref={field.ref}
                  aria-invalid={Boolean(colorError)}
                  aria-describedby={
                    colorError ? 'category-color-error' : undefined
                  }
                />
              )}
            />
          </FormField>
        </div>

        <FormField
          id="category-icon"
          label="Ícone"
          error={iconError}
          className="flex min-h-0 flex-1 flex-col sm:flex-none"
        >
          <CategoryIconPicker
            id="category-icon"
            value={icon}
            color={color}
            invalid={Boolean(iconError)}
            describedBy={iconError ? 'category-icon-error' : undefined}
            className="sm:flex-none"
            onValueChange={(value) =>
              form.setValue('icon', value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </FormField>

        {category && (
          <div className="shrink-0">
            <SwitchField
              id="category-active"
              label={isActive ? 'Categoria ativa' : 'Categoria arquivada'}
              description={
                isActive
                  ? 'Disponível para usar nas movimentações.'
                  : 'Fica no fim da lista e não aparece nas opções ativas.'
              }
              checked={isActive}
              disabled={isSaving}
              onCheckedChange={(checked) =>
                form.setValue('is_active', checked, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </div>
        )}

        <div className="shrink-0 space-y-3">
          <FormValidationSummary
            errors={form.formState.errors}
            submitted={form.formState.submitCount > 0}
          />
          {saveError && (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          )}
        </div>

        <div className="mt-auto flex shrink-0 flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={isSaving}
          >
            {isSaving
              ? 'Salvando...'
              : category
                ? 'Salvar alterações'
                : 'Criar categoria'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
