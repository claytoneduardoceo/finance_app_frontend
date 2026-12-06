import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import type { OnboardingRecurringData } from '@/features/accounts/onboarding/account-onboarding-review-model'

export type ConversionHistoryItem = {
  id: string
  name: string
  date: string
  amount: string
  previousStatus: 'needs_review' | 'ready' | 'approved'
}

export type RecurrenceConversionValues = {
  name: string
  seriesType: OnboardingRecurringData['series_type']
  frequency: NonNullable<OnboardingRecurringData['frequency']>
}

type Props = {
  open: boolean
  historyItems: ConversionHistoryItem[]
  direction: 'income' | 'expense'
  canCreateInstallment: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (values: RecurrenceConversionValues) => void
}

const frequencyOptions: SelectOption[] = [
  { value: 'daily', label: 'Diária' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'yearly', label: 'Anual' },
]

const expenseTypeOptions: SelectOption[] = [
  { value: '', label: 'Selecione o tipo' },
  { value: 'bill', label: 'Conta' },
  { value: 'subscription', label: 'Assinatura' },
  { value: 'debt', label: 'Dívida parcelada' },
]

export function AccountOnboardingConvertDialog({
  open,
  historyItems,
  direction,
  canCreateInstallment,
  isSaving,
  onOpenChange,
  onConfirm,
}: Props) {
  const [name, setName] = useState(historyItems[0]?.name ?? '')
  const [seriesType, setSeriesType] = useState<
    OnboardingRecurringData['series_type'] | ''
  >(direction === 'income' ? 'income' : '')
  const [frequency, setFrequency] =
    useState<NonNullable<OnboardingRecurringData['frequency']>>('monthly')

  const isInstallment = seriesType === 'debt' || seriesType === 'installment'
  const typeOptions = direction === 'income'
    ? [{ value: 'income', label: 'Renda' }]
    : [
        ...expenseTypeOptions,
        ...(canCreateInstallment
          ? [{ value: 'installment', label: 'Compra parcelada' }]
          : []),
      ]

  return (
    <Dialog
      open={open}
      title="Converter histórico em recorrência"
      onOpenChange={(nextOpen) => {
        if (!isSaving) onOpenChange(nextOpen)
      }}
      className="max-w-xl"
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          As movimentações selecionadas serão vinculadas como histórico. Nada será
          criado na conta até você confirmar o item no onboarding e finalizar a importação.
        </p>
        <ul className="max-h-36 space-y-1 overflow-y-auto rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
          {historyItems.map((item) => (
            <li key={item.id}>
              {item.date} · {item.name} · {item.amount}
            </li>
          ))}
        </ul>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="onboarding-convert-name" label="Nome sugerido">
            <Input
              id="onboarding-convert-name"
              value={name}
              onChange={(event) => setName(event.currentTarget.value)}
            />
          </FormField>
          <FormField id="onboarding-convert-type" label="Tipo do item">
            <Select
              id="onboarding-convert-type"
              value={seriesType}
              options={typeOptions}
              onValueChange={(value) => {
                setSeriesType(value as OnboardingRecurringData['series_type'])
                if (value === 'debt' || value === 'installment') {
                  setFrequency('monthly')
                }
              }}
            />
          </FormField>
          <FormField id="onboarding-convert-frequency" label="Periodicidade">
            <Select
              id="onboarding-convert-frequency"
              value={frequency}
              options={frequencyOptions}
              disabled={isInstallment}
              onValueChange={(value) => {
                if (value) {
                  setFrequency(value as NonNullable<OnboardingRecurringData['frequency']>)
                }
              }}
            />
          </FormField>
        </div>
        {isInstallment && (
          <p className="rounded-md bg-muted/30 p-3 text-xs text-muted-foreground">
            A quantidade total e o número da próxima parcela serão definidos na revisão
            do item em Contas.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (!seriesType || !name.trim()) return
              onConfirm({
                name: name.trim(),
                seriesType,
                frequency: isInstallment ? 'monthly' : frequency,
              })
            }}
            disabled={isSaving || !seriesType || !name.trim()}
          >
            Criar sugestão no onboarding
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
