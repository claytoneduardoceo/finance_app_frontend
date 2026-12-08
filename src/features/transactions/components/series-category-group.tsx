import { ArrowLeftRight, Plus, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/features/accounts/account-utils'
import { CategoryIcon } from '@/features/categories/category-icon'
import { isCategoryIconName } from '@/features/categories/category-icon-data'
import { SeriesListItem } from '@/features/transactions/components/series-list-item'
import type {
  FinancialSeriesCategoryGroup,
  FinancialSeriesListItem,
} from '@/features/transactions/series-list-model'
import type { TransactionKind } from '@/features/transactions/transaction-types'

type Props = {
  group: FinancialSeriesCategoryGroup
  kind: Exclude<TransactionKind, 'one_off'>
  userId: string
  expandedId: string | null
  onToggleExpanded: (id: string) => void
  onOpenOccurrence: (id: string) => void
  onEdit: (series: FinancialSeriesListItem) => void
  onAdd: (categoryId: string | null) => void
}

export function SeriesCategoryGroup({
  group, kind, userId, expandedId, onToggleExpanded, onOpenOccurrence, onEdit, onAdd,
}: Props) {
  const categoryName = kind === 'transfer'
    ? 'Transferências internas'
    : group.category?.name ?? 'Sem categoria'
  const categoryIcon =
    group.category && isCategoryIconName(group.category.icon)
      ? group.category.icon
      : null
  const total = group.items.reduce(
    (sum, item) => sum + (item.amount ?? 0),
    0,
  )
  const variableCount = group.items.filter((item) => item.amount === null).length
  const itemCount = group.items.length
  const itemCountLabel = `${itemCount} ${itemCount === 1 ? 'item' : 'itens'}`
  const variableLabel = variableCount === 1 ? 'valor variável' : 'valores variáveis'
  const categoryColor = group.category?.color ?? 'var(--primary)'
  const totalLabel = variableCount === 0
    ? `Total: ${formatCurrency(total)}`
    : total === 0
      ? 'Total variável'
      : `Total definido: ${formatCurrency(total)} + ${variableCount} ${variableLabel}`

  return (
    <li>
      <section
        aria-labelledby={`series-category-${group.id}`}
        className="relative overflow-hidden rounded-2xl border-2 bg-card bg-gradient-to-br shadow-sm shadow-primary/[0.035]"
        style={{
          borderColor: `color-mix(in srgb, ${categoryColor} 75%, transparent)`,
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${categoryColor} 20%, var(--app-card)) 0%, color-mix(in srgb, ${categoryColor} 10%, var(--app-card)) 48%, var(--app-card) 100%)`,
        }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-4 left-0 w-1 rounded-r-full"
          style={{ backgroundColor: categoryColor }}
        />
        <header className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset"
            style={{
              backgroundColor: `color-mix(in srgb, ${categoryColor} 25%, transparent)`,
              color: categoryColor,
              boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${categoryColor} 50%, transparent)`,
            }}
          >
            {kind === 'transfer' ? (
              <ArrowLeftRight size={21} aria-hidden="true" />
            ) : categoryIcon ? (
              <CategoryIcon
                name={categoryIcon}
                color={categoryColor}
                className="size-[21px]"
              />
            ) : (
              <Tag size={21} aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1 pt-0.5">
            <h2
              id={`series-category-${group.id}`}
              className="truncate text-base font-semibold leading-5 tracking-tight text-foreground sm:text-[17px]"
            >
              {categoryName}
            </h2>
            <p
              className="mt-1.5 truncate text-xs text-muted-foreground"
            >
              {itemCountLabel} <span aria-hidden="true">·</span> {totalLabel}
            </p>
          </span>
          <Button
            type="button"
            variant="ghost"
            aria-label={`Novo lançamento em ${categoryName}`}
            classNames={{
              label: 'flex-col items-center gap-0 text-center',
            }}
            className="h-auto min-w-12 shrink-0 flex-col items-center gap-0 rounded-lg px-2 py-1 text-muted-foreground hover:bg-transparent hover:text-primary"
            onClick={() => onAdd(group.category ? group.id : null)}
          >
            <Plus size={22} aria-hidden="true" />
            <span className="text-center text-[10px] font-medium leading-none">Novo</span>
          </Button>
        </header>

        <ul
          aria-label={`Itens da categoria ${categoryName}`}
          className="pb-1"
        >
          {group.items.map((series) => (
            <SeriesListItem
              key={series.id}
              series={series}
              kind={kind}
              userId={userId}
              expanded={expandedId === series.id}
              onToggleExpanded={() => onToggleExpanded(series.id)}
              onOpenOccurrence={onOpenOccurrence}
              onOpen={() => onEdit(series)}
            />
          ))}
        </ul>

      </section>
    </li>
  )
}
