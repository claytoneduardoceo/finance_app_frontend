import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { isCardAccountVisibleInBudget } from '@/features/accounts/accounts-service'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useAccountVisibility } from '@/features/financial-settings/hooks/use-account-visibility'

export function AccountVisibilityManager({ userId }: { userId: string }) {
  const accounts = useAccounts(userId)
  const visibility = useAccountVisibility(userId)
  const [error, setError] = useState<string | null>(null)

  if (accounts.isPending || visibility.isPending) return <p role="status" className="text-sm text-muted-foreground">Carregando exibição...</p>
  if (accounts.isError || visibility.isError || !accounts.data || !visibility.data) {
    return <div className="space-y-3">
      <p role="alert" className="text-sm text-destructive">Não foi possível carregar as configurações de exibição.</p>
      <Button type="button" variant="outline" onClick={() => { void accounts.refetch(); void visibility.refetch() }}>Tentar novamente</Button>
    </div>
  }

  const cards = accounts.data.cardAccounts
  const banks = accounts.data.bankAccounts.filter((account) => account.is_active && account.account_type !== 'benefits')
  const sections = [
    { key: 'invoices', label: 'Faturas', items: cards.map((account) => ({ id: account.id, name: account.name, detail: account.institution_name, visible: !visibility.data.invoices.includes(account.id), card: account })) },
    { key: 'statement', label: 'Extrato', items: banks.map((account) => ({ id: account.id, name: account.name, detail: account.bank_name, visible: !visibility.data.statement.includes(account.id), card: null })) },
    { key: 'budget', label: 'Orçamento', items: cards.filter((account) => account.is_active).map((account) => ({ id: account.id, name: account.name, detail: account.institution_name, visible: isCardAccountVisibleInBudget(account), card: account })) },
  ] as const

  return <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
    <div><h2 className="text-base font-semibold">Exibição</h2>
      <p className="mt-1 text-sm text-muted-foreground">Escolha quais contas aparecem em cada tela. No Extrato, contas ocultas continuam incluídas em Todas.</p>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {sections.map((section) => <section key={section.key} className="rounded-lg border border-border p-3">
      <h3 className="mb-2 text-sm font-semibold">{section.label}</h3>
      {section.items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma conta disponível.</p> :
        <ul className="divide-y divide-border/60">{section.items.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0"><span className="block truncate text-sm font-medium">{item.name}</span>
            {item.detail && <span className="block truncate text-xs text-muted-foreground">{item.detail}</span>}
          </span>
          <Switch aria-label={`Exibir ${item.name} em ${section.label}`} checked={item.visible}
            disabled={accounts.isSaving || visibility.isSaving}
            onCheckedChange={(visible) => {
              setError(null)
              if (section.key === 'budget') {
                if (!item.card) {
                  setError('Conta de crédito não encontrada.')
                  return
                }
                void accounts.setCardBudgetVisibility(item.card, visible).catch((failure: unknown) =>
                  setError(failure instanceof Error ? failure.message : 'Não foi possível salvar a exibição.'))
              } else {
                void visibility.setVisibility({ section: section.key, accountId: item.id, visible }).catch((failure: unknown) =>
                  setError(failure instanceof Error ? failure.message : 'Não foi possível salvar a exibição.'))
              }
            }} />
        </li>)}</ul>}
    </section>)}
  </div>
}
