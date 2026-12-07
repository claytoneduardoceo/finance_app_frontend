import { Checkbox } from '@/components/ui/checkbox'
import { FormField } from '@/components/ui/form-field'
import { Button } from '@/components/ui/button'
import { GitMerge } from 'lucide-react'
import { CreditPurchaseDescriptionEditor } from '@/features/accounts/onboarding/components/credit-purchase-description-editor'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import { CategorySelect } from '@/features/categories/components/category-select'
import type { Category } from '@/features/categories/category-service'
import type { BulkTransactionImportItem } from '@/features/transactions/bulk-transaction-import-types'

export function BulkTransactionImportItemEditor({
  userId,
  item,
  categories,
  expanded,
  onCreateMapping,
  onChange,
}: {
  userId: string
  item: BulkTransactionImportItem
  categories: Category[]
  expanded: boolean
  onCreateMapping: (description: string) => void
  onChange: (next: BulkTransactionImportItem) => void
}) {
  return (
    <article
      className={`grid gap-3 rounded-md border border-border bg-card p-3 ${
        expanded
          ? 'sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.8fr)]'
          : ''
      }`}
    >
      <div className="min-w-0 space-y-2">
        <div className="flex min-w-0 items-center gap-2">
        <Checkbox
          id={`include-${item.source_key}`}
          checked={item.include}
          aria-label={`Incluir ${item.name}`}
          onChange={(event) =>
            onChange({ ...item, include: event.currentTarget.checked })
          }
        />
          <div className="min-w-0 flex-1">
            <CreditPurchaseDescriptionEditor
              description={item.name}
              onSave={(name) => onChange({ ...item, name })}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Criar regra de mapeamento para este item"
            onClick={() => onCreateMapping(item.name)}
          >
            <GitMerge size={15} aria-hidden="true" />
            Mapear
          </Button>
        </div>
        <p className="pl-7 text-xs text-muted-foreground">
          {formatDate(item.date)} · {formatCurrency(Number(item.amount))}
          {item.installment_count !== null &&
            ` · Parcela ${item.installment_number}/${item.installment_count}`}
        </p>
        {item.confidence < 0.85 && (
          <p className="pl-7 text-xs text-warning">
            {item.confidence < 0.85
              ? 'Revisão recomendada: '
              : 'Análise automática: '}
            {item.reason}
          </p>
        )}
      </div>

      {expanded && (
        <div className="space-y-3">
          {item.direction !== 'transfer' ? (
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
          ) : (
            <p className="text-xs text-muted-foreground">
              Transferência para a conta selecionada.
            </p>
          )}
        </div>
      )}
    </article>
  )
}

