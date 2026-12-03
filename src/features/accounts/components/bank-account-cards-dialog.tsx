import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyListAction } from '@/components/ui/empty-list-action'
import { ListAddToolbarButton } from '@/components/ui/list-add-actions'
import { StatusBadge } from '@/components/ui/status-badge'
import { SwitchField } from '@/components/ui/switch-field'
import type {
  BankAccount,
  BankCard,
} from '@/features/accounts/accounts-service'

type BankAccountCardsDialogProps = {
  account: BankAccount | null
  cards: BankCard[]
  isSaving: boolean
  actionError: string | null
  onOpenChange: (open: boolean) => void
  onAddCard: () => void
  onEditCard: (card: BankCard) => void
  onToggleCardActive: (card: BankCard, isActive: boolean) => void
}

const paymentMethodLabels: Record<string, string> = {
  debit: 'Débito',
  credit: 'Crédito',
  benefit_card: 'Benefícios',
}

export function BankAccountCardsDialog({
  account,
  cards,
  isSaving,
  actionError,
  onOpenChange,
  onAddCard,
  onEditCard,
  onToggleCardActive,
}: BankAccountCardsDialogProps) {
  const accountCards = account
    ? cards.filter((card) => card.bank_account_id === account.id)
    : []

  return (
    <Dialog
      open={account !== null}
      title={`Cartões · ${account?.name ?? 'Conta bancária'}`}
      onOpenChange={onOpenChange}
      className="max-w-xl"
    >
      {account && (
        <section aria-label="Cartões da conta bancária" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Cartões identificam a origem e a função usada na movimentação.
            </p>
            <ListAddToolbarButton
              label="Adicionar cartão"
              onClick={onAddCard}
              disabled={isSaving}
            />
          </div>

          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}

          {accountCards.length > 0 ? (
            <ul className="max-h-[min(55dvh,28rem)] space-y-2 overflow-y-auto overscroll-contain">
              {accountCards.map((card) => (
                <li
                  key={card.id}
                  className="flex min-h-[3.75rem] items-center gap-2 rounded-md border border-border bg-card px-2.5 py-2"
                >
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Editar cartão ${card.name ?? card.last_four_digits}`}
                    className="h-auto min-h-10 min-w-0 flex-1 justify-start p-0 text-left"
                    disabled={isSaving}
                    onClick={() => onEditCard(card)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {card.name || 'Cartão'}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        Final {card.last_four_digits}
                        {' · '}
                        {card.payment_methods
                          .map((method) => paymentMethodLabels[method])
                          .filter(Boolean)
                          .join(' + ')}
                      </span>
                    </span>
                    <StatusBadge
                      status={card.is_active ? 'active' : 'inactive'}
                      className="mr-2"
                    />
                    <Pencil
                      size={15}
                      aria-hidden="true"
                      className="text-muted-foreground"
                    />
                  </Button>
                  <SwitchField
                    label={card.is_active ? 'Ativo' : 'Inativo'}
                    checked={card.is_active}
                    disabled={isSaving}
                    className="shrink-0"
                    onCheckedChange={(checked) =>
                      onToggleCardActive(card, checked)
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <ul>
              <EmptyListAction
                label="Clique para adicionar o primeiro cartão"
                onClick={onAddCard}
                disabled={isSaving}
              />
            </ul>
          )}
        </section>
      )}
    </Dialog>
  )
}
