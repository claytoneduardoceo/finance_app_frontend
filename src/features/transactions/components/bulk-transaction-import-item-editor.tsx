import { Checkbox } from '@/components/ui/checkbox'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { CategorySelect } from '@/features/categories/components/category-select'
import type { Category } from '@/features/categories/category-service'
import type { BankAccount } from '@/features/accounts/accounts-service'
import type { BulkTransactionImportItem } from '@/features/transactions/bulk-transaction-import-types'

export function BulkTransactionImportItemEditor({
  userId,
  item,
  categories,
  bankAccounts,
  sourceBankAccountId,
  creditMode,
  onChange,
}: {
  userId: string
  item: BulkTransactionImportItem
  categories: Category[]
  bankAccounts: BankAccount[]
  sourceBankAccountId: string
  creditMode: boolean
  onChange: (next: BulkTransactionImportItem) => void
}) {
  return (
    <article className="space-y-3 rounded-md border border-border bg-card p-3">
      <div className="flex items-start gap-3">
        <Checkbox
          id={`include-${item.source_key}`}
          checked={item.include}
          aria-label={`Incluir ${item.name}`}
          onChange={(event) =>
            onChange({ ...item, include: event.currentTarget.checked })
          }
        />
        <div className="min-w-0 flex-1">
          <Input
            value={item.name}
            aria-label="Descrição do lançamento"
            maxLength={120}
            onChange={(event) =>
              onChange({ ...item, name: event.currentTarget.value })
            }
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {item.confidence < 0.85
              ? 'Revisão recomendada: '
              : 'Análise automática: '}
            {item.reason}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField id={`date-${item.source_key}`} label="Data">
          <DatePicker
            id={`date-${item.source_key}`}
            value={item.date}
            onValueChange={(date) => onChange({ ...item, date })}
          />
        </FormField>
        <FormField id={`amount-${item.source_key}`} label="Valor">
          <CurrencyInput
            id={`amount-${item.source_key}`}
            value={item.amount}
            onValueChange={(amount) => onChange({ ...item, amount })}
          />
        </FormField>
        {!creditMode && (
          <FormField id={`direction-${item.source_key}`} label="Tipo">
            <Select
              id={`direction-${item.source_key}`}
              value={item.direction}
              options={[
                { value: 'expense', label: 'Saída' },
                { value: 'income', label: 'Entrada' },
                { value: 'transfer', label: 'Transferência' },
              ]}
              aria-label="Tipo da movimentação"
              onValueChange={(direction) =>
                onChange({
                  ...item,
                  direction: direction as BulkTransactionImportItem['direction'],
                  category_id:
                    direction === 'transfer' ? null : item.category_id,
                })
              }
            />
          </FormField>
        )}
        {item.direction !== 'transfer' && (
          <FormField id={`category-${item.source_key}`} label="Categoria">
            <CategorySelect
              id={`category-${item.source_key}`}
              userId={userId}
              value={item.category_id ?? ''}
              categories={categories}
              categoryType={item.direction === 'income' ? 'income' : 'expense'}
              aria-label="Categoria"
              onValueChange={(categoryId) =>
                onChange({ ...item, category_id: categoryId || null })
              }
            />
          </FormField>
        )}
        {item.direction === 'transfer' && (
          <FormField
            id={`destination-${item.source_key}`}
            label="Conta de destino"
          >
            <Select
              id={`destination-${item.source_key}`}
              value={item.destination_bank_account_id ?? ''}
              options={[
                { value: '', label: 'Selecione a conta' },
                ...bankAccounts.filter((account) =>
                  account.id !== sourceBankAccountId,
                ).map((account) => ({
                  value: account.id,
                  label: account.name,
                })),
              ]}
              aria-label="Conta de destino"
              onValueChange={(accountId) =>
                onChange({
                  ...item,
                  destination_bank_account_id: accountId || null,
                })
              }
            />
          </FormField>
        )}
      </div>

      {!creditMode && (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id={`payment-${item.source_key}`}
            label="Forma de pagamento"
          >
            <Select
              id={`payment-${item.source_key}`}
              value={item.payment_method ?? ''}
              options={[
                { value: '', label: 'Selecionar' },
                { value: 'pix', label: 'Pix' },
                { value: 'debit', label: 'Débito' },
                { value: 'bank_transfer', label: 'Transferência bancária' },
                { value: 'direct_debit', label: 'Débito automático' },
                { value: 'boleto', label: 'Boleto' },
                { value: 'cash', label: 'Dinheiro' },
                { value: 'other', label: 'Outra' },
              ]}
              aria-label="Forma de pagamento"
              onValueChange={(paymentMethod) =>
                onChange({
                  ...item,
                  payment_method:
                    paymentMethod
                      ? paymentMethod as NonNullable<BulkTransactionImportItem['payment_method']>
                      : null,
                })
              }
            />
          </FormField>
          <label className="flex items-end gap-2 pb-1 text-sm">
            <Checkbox
              checked={item.settled}
              onChange={(event) =>
                onChange({ ...item, settled: event.currentTarget.checked })
              }
            />
            Já realizado
          </label>
        </div>
      )}
      {creditMode && item.installment_count && (
        <div className="grid max-w-md gap-3 sm:grid-cols-2">
          <FormField
            id={`installment-number-${item.source_key}`}
            label="Parcela atual"
          >
            <Input
              id={`installment-number-${item.source_key}`}
              inputMode="numeric"
              value={item.installment_number ?? ''}
              onChange={(event) =>
                onChange({
                  ...item,
                  installment_number:
                    Number(event.currentTarget.value) || null,
                })
              }
            />
          </FormField>
          <FormField
            id={`installment-count-${item.source_key}`}
            label="Total de parcelas"
          >
            <Input
              id={`installment-count-${item.source_key}`}
              inputMode="numeric"
              value={item.installment_count ?? ''}
              onChange={(event) =>
                onChange({
                  ...item,
                  installment_count:
                    Number(event.currentTarget.value) || null,
                })
              }
            />
          </FormField>
        </div>
      )}
    </article>
  )
}

