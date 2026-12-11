import { formatCurrency } from '@/features/accounts/account-utils'

const paymentMethodLabels: Record<string, string> = {
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  pix: 'Pix',
  cash: 'Dinheiro',
  bank_transfer: 'Transferência bancária',
  direct_debit: 'Débito automático',
  payroll_deduction: 'Desconto em folha',
  benefit_card: 'Cartão de benefícios',
  boleto: 'Boleto',
  other: 'Outro',
}

export function paymentMethodLabel(value: string | null) {
  return value ? paymentMethodLabels[value] ?? value : 'Não informado'
}

export function formatDetailDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    .format(new Date(`${value}T12:00:00`))
}

export function DetailRow({ label, value, tone }: { label: string; value: string; tone?: 'warning' }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={`min-w-0 truncate text-right font-medium ${tone === 'warning' ? 'text-warning' : 'text-foreground'}`}>
        {value}
      </dd>
    </div>
  )
}

type TransactionDetailProps = {
  name: string
  amount: number
  date: string
  account: string
  paymentMethod: string | null
  extra?: { label: string; value: string }
}

// Amounts in cents.
export function TransactionDetail({ name, amount, date, account, paymentMethod, extra }: TransactionDetailProps) {
  return (
    <li className="rounded-sm border border-border/60 bg-muted/40 px-2.5 py-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-semibold text-foreground">{name}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {formatCurrency(amount / 100)}
        </span>
      </div>
      <dl className="mt-1.5 space-y-0.5">
        <DetailRow label="Data" value={formatDetailDate(date)} />
        <DetailRow label="Conta" value={account} />
        <DetailRow label="Pagamento" value={paymentMethodLabel(paymentMethod)} />
        {extra && <DetailRow label={extra.label} value={extra.value} />}
      </dl>
    </li>
  )
}
