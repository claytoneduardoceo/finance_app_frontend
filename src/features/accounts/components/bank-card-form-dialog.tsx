import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { FormValidationSummary } from '@/components/ui/form-validation-summary'
import { Input } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch-field'
import {
  bankCardFormSchema,
  type BankCardFormValues,
} from '@/features/accounts/account-form-schemas'
import type {
  BankAccount,
  BankCard,
} from '@/features/accounts/accounts-service'

type BankCardFormDialogProps = {
  open: boolean
  account: BankAccount
  card: BankCard | null
  hasCreditAccount: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (values: BankCardFormValues) => Promise<unknown>
}

function getDefaultMethods(
  account: BankAccount,
  card: BankCard | null,
): BankCardFormValues['payment_methods'] {
  if (account.account_type === 'benefits') {
    return ['benefit_card']
  }
  if (card) {
    return card.payment_methods.filter(
      (method): method is BankCardFormValues['payment_methods'][number] =>
        method === 'debit' ||
        method === 'credit' ||
        method === 'benefit_card',
    )
  }
  return account.account_type === 'benefits'
    ? ['benefit_card']
    : ['debit']
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível salvar o cartão.'
}

export function BankCardFormDialog({
  open,
  account,
  card,
  hasCreditAccount,
  isSaving,
  onOpenChange,
  onSave,
}: BankCardFormDialogProps) {
  const [saveError, setSaveError] = useState<string | null>(null)
  const form = useForm<BankCardFormValues>({
    resolver: zodResolver(bankCardFormSchema),
    mode: 'onChange',
    defaultValues: {
      name: card?.name ?? '',
      last_four_digits: card?.last_four_digits ?? '',
      payment_methods: getDefaultMethods(account, card),
      is_active: card?.is_active ?? true,
    },
  })

  const paymentMethods =
    useWatch({ control: form.control, name: 'payment_methods' }) ?? []
  const isActive = useWatch({ control: form.control, name: 'is_active' })
  const errors = form.formState.errors
  const isBenefitsAccount = account.account_type === 'benefits'
  const keepsUnavailableCredit =
    card?.payment_methods.includes('credit') && !hasCreditAccount

  async function submit(values: BankCardFormValues) {
    setSaveError(null)
    try {
      await onSave(values)
      onOpenChange(false)
    } catch (error) {
      setSaveError(getErrorMessage(error))
    }
  }

  function toggleMethod(
    method: BankCardFormValues['payment_methods'][number],
    checked: boolean,
  ) {
    const next = checked
      ? [...paymentMethods, method]
      : paymentMethods.filter((selected) => selected !== method)
    form.setValue('payment_methods', next, {
      shouldDirty: true,
      shouldValidate: true,
    })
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
          id="bank-card-name"
          label="Identificação (opcional)"
          error={errors.name?.message}
        >
          <Input
            id="bank-card-name"
            autoFocus
            maxLength={80}
            placeholder="Ex.: Cartão múltiplo"
            aria-invalid={Boolean(errors.name)}
            {...form.register('name')}
          />
        </FormField>

        <FormField
          id="bank-card-last-four"
          label="Últimos quatro dígitos"
          error={errors.last_four_digits?.message}
        >
          <Input
            id="bank-card-last-four"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="1234"
            aria-invalid={Boolean(errors.last_four_digits)}
            {...form.register('last_four_digits')}
          />
        </FormField>

        {!isBenefitsAccount && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Funções do cartão</legend>
          <>
              <Checkbox
                label="Débito"
                checked={paymentMethods.includes('debit')}
                onChange={(event) =>
                  toggleMethod('debit', event.currentTarget.checked)
                }
              />
              {(hasCreditAccount || keepsUnavailableCredit) && (
                <Checkbox
                  label={
                    keepsUnavailableCredit
                      ? 'Crédito (conta de crédito inativa)'
                      : 'Crédito'
                  }
                  checked={paymentMethods.includes('credit')}
                  disabled={!hasCreditAccount}
                  onChange={(event) =>
                    toggleMethod('credit', event.currentTarget.checked)
                  }
                />
              )}
          </>
          {errors.payment_methods?.message && (
            <p role="alert" className="text-sm text-destructive">
              {errors.payment_methods.message}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Um cartão pode ter mais de uma função. Crédito fica disponível
            quando há uma conta de crédito nesta conta bancária.
          </p>
        </fieldset>
        )}
        {isBenefitsAccount && (
          <p className="text-xs text-muted-foreground">
            Este cartão usa automaticamente a forma de pagamento de benefícios.
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          O número completo do cartão não é armazenado.
        </p>

        {card && (
          <SwitchField
            id="bank-card-active"
            label={isActive ? 'Cartão ativo' : 'Cartão arquivado'}
            checked={isActive}
            disabled={isSaving}
            onCheckedChange={(checked) =>
              form.setValue('is_active', checked, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        )}

        <FormValidationSummary
          errors={errors}
          submitted={form.formState.submitCount > 0}
        />
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSaving}>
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
