import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatCurrency, formatDate } from '@/features/accounts/account-utils'
import type { PossibleInvoiceDuplicate } from '@/features/transactions/bulk-transaction-import-duplicates'

type Props = {
  duplicates: PossibleInvoiceDuplicate[]
  selectedKeys: string[]
  onSelectionChange: (keys: string[]) => void
  onContinue: () => void
}

export function BulkTransactionImportDuplicates({
  duplicates,
  selectedKeys,
  onSelectionChange,
  onContinue,
}: Props) {
  return (
    <section className="space-y-3 rounded-md border border-warning/40 bg-warning/5 p-4">
      <div>
        <h2 className="text-sm font-semibold">Possíveis itens duplicados</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Confira os itens já existentes nesta fatura. Os itens marcados serão
          desconsiderados; desmarque compras diferentes que deseja manter.
        </p>
      </div>
      <ul className="space-y-2">
        {duplicates.map(({ item, existing }) => (
          <li key={item.source_key} className="rounded-md border border-border bg-card p-3">
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={selectedKeys.includes(item.source_key)}
                aria-label={`Desconsiderar ${item.name}`}
                onChange={(event) => onSelectionChange(
                  event.currentTarget.checked
                    ? [...selectedKeys, item.source_key]
                    : selectedKeys.filter((key) => key !== item.source_key),
                )}
              />
              <span>
                <span className="font-medium">{item.name}</span>
                {' · '}{formatDate(item.date)}{' · '}{formatCurrency(Number(item.amount))}
                {item.installment_count !== null &&
                  ` · Parcela ${item.installment_number}/${item.installment_count}`}
              </span>
            </label>
            <p className="mt-1 pl-7 text-xs text-muted-foreground">
              Na fatura: {existing.map((candidate) =>
                candidate.charge_date ? formatDate(candidate.charge_date) : 'data não informada',
              ).join(', ')}
            </p>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <Button type="button" onClick={onContinue}>
          Confirmar e continuar
        </Button>
      </div>
    </section>
  )
}
