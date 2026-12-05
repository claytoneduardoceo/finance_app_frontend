import type { CashFlowClassification } from '@/features/cash-flow/cash-flow-types'

const statusContent: Record<
  CashFlowClassification,
  { label: string; className: string }
> = {
  realized: {
    label: 'Realizada',
    className: 'bg-income/10 text-income',
  },
  planned: {
    label: 'Prevista',
    className: 'bg-primary/10 text-primary',
  },
  awaiting_confirmation: {
    label: 'Aguardando confirmação',
    className: 'bg-warning/15 text-warning',
  },
}

export function CashFlowStatusBadge({
  status,
}: {
  status: CashFlowClassification
}) {
  const content = statusContent[status]
  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${content.className}`}
    >
      {content.label}
    </span>
  )
}
