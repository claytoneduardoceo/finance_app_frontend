import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  creditCardFormSchema,
  type CreditCardFormValues,
} from '@/features/accounts/account-form-schemas'
import type { CreditCard } from '@/features/accounts/accounts-service'

type CreditCardFormDialogProps = {
  open: boolean
  card: CreditCard | null
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: CreditCardFormValues) => Promise<unknown>
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar o cartão.'
}

export function CreditCardFormDialog({
  open,
  card,
  isSaving,
  onOpenChange,
  onSave,
}: CreditCardFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const form = useForm<CreditCardFormValues>({
    resolver: zodResolver(creditCardFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: card?.name ?? '',
      last_four_digits: card?.last_four_digits ?? '',
      is_active: card?.is_active ?? true,
    },
  })

  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const errors = form.formState.errors

  async function submit(values: CreditCardFormValues) {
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
      title={card ? 'Editar cartão' : 'Adicionar cartão'}
      onOpenChange={onOpenChange}
      className="max-w-md"
    >
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(submit)}
      >
        <FormField
          id="credit-card-name"
          label="Identificação (opcional)"
          error={errors.name?.message}
        >
          <Input
            id="credit-card-name"
            autoFocus
            maxLength={80}
            placeholder="Ex.: Cartão virtual"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={
              errors.name ? 'credit-card-name-error' : undefined
            }
            {...form.register('name')}
          />
        </FormField>

        <FormField
          id="credit-card-last-four"
          label="Últimos quatro dígitos"
          error={errors.last_four_digits?.message}
        >
          <Input
            id="credit-card-last-four"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="1234"
            aria-invalid={Boolean(errors.last_four_digits)}
            aria-describedby={
              errors.last_four_digits
                ? 'credit-card-last-four-error'
                : undefined
            }
            {...form.register('last_four_digits')}
          />
        </FormField>

        <p className="text-xs text-muted-foreground">
          O número completo do cartão não é armazenado.
        </p>

        {card && (
          <FormField id="credit-card-active" label="Status">
            <div className="flex items-center justify-between gap-4 rounded-md bg-muted/60 px-3 py-3">
              <p className="text-sm font-medium">
                {isActive ? 'Ativo' : 'Arquivado'}
              </p>
              <Switch
                id="credit-card-active"
                aria-label="Cartão ativo"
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
          </FormField>
        )}

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSaving || !form.formState.isValid}>
            {isSaving
              ? 'Salvando...'
              : card
                ? 'Salvar alterações'
                : 'Adicionar cartão'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
