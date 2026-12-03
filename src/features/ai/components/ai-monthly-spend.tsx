import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/tooltip'
import { useAiMonthlySpend } from '@/features/ai/hooks/use-ai-monthly-spend'

type AiMonthlySpendProps = {
  userId: string
}

const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'USD',
})

export function AiMonthlySpend({ userId }: AiMonthlySpendProps) {
  const spendQuery = useAiMonthlySpend(userId)

  if (spendQuery.isPending) {
    return (
      <p role="status" className="text-xs text-muted-foreground">
        Carregando uso da OpenAI...
      </p>
    )
  }

  if (spendQuery.isError) {
    return (
      <div className="flex items-center justify-between gap-2">
        <p role="alert" className="text-xs text-destructive">
          {spendQuery.error instanceof Error
            ? spendQuery.error.message
            : 'Não foi possível carregar o uso da OpenAI.'}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0 px-2"
          onClick={() => void spendQuery.refetch()}
          disabled={spendQuery.isFetching}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  const { spentUsd, limitUsd, percentage } = spendQuery.data
  const progressValue = Math.min(Math.max(percentage, 0), 100)

  return (
    <div className="space-y-1.5" aria-label="Uso mensal da OpenAI">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">OpenAI neste mês</span>
        <div className="flex items-center">
          <span className="font-medium tabular-nums">{Math.round(percentage)}%</span>
          <Tooltip
            type="Information"
            content={`Gasto neste mês: ${currencyFormatter.format(spentUsd)} de ${currencyFormatter.format(limitUsd)}`}
          />
        </div>
      </div>
      <div
        role="progressbar"
        aria-label="Limite mensal de gastos da OpenAI"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressValue}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${progressValue}%` }}
        />
      </div>
    </div>
  )
}
