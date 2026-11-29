import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { EmptyListAction } from '@/components/ui/empty-list-action'
import {
  InlineListAddAction,
  ListAddToolbarButton,
} from '@/components/ui/list-add-actions'
import { StatusBadge } from '@/components/ui/status-badge'
import { Switch } from '@/components/ui/switch'
import { formatCurrency } from '@/features/accounts/account-utils'
import { useListAddPlacement } from '@/components/ui/use-list-add-placement'
import type {
  CardAccount,
  CreditCard,
} from '@/features/accounts/accounts-service'

type CardAccountDetailsDialogProps = {
  account: CardAccount | null
  cards: CreditCard[]
  isSaving: boolean
  actionError: string | null
  onOpenChange: (open: boolean) => void
  onEditAccount: () => void
  onAddCard: () => void
  onEditCard: (card: CreditCard) => void
  onToggleCardActive: (card: CreditCard, isActive: boolean) => void
}

export function CardAccountDetailsDialog({
  account,
  cards,
  isSaving,
  actionError,
  onOpenChange,
  onEditAccount,
  onAddCard,
  onEditCard,
  onToggleCardActive,
}: CardAccountDetailsDialogProps) {
  const accountCards = account
    ? cards.filter((card) => card.card_account_id === account.id)
    : []
  const listAddAction = useListAddPlacement<HTMLDivElement>(
    accountCards.length,
    account !== null,
    account?.id ?? 'closed',
  )

  return (
    <Dialog
      open={account !== null}
      title={account?.name ?? 'Conta de crédito'}
      onOpenChange={onOpenChange}
      className="max-w-xl"
    >
      {account && (
        <div className="space-y-5">
          <section
            aria-label="Dados da conta de crédito"
            className="space-y-3 rounded-md bg-muted/40 p-3 sm:p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium">
                  {account.institution_name}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Limite:{' '}
                  {account.credit_limit === null
                    ? 'Não informado'
                    : formatCurrency(account.credit_limit)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {account.closing_day
                    ? `Fecha dia ${account.closing_day}`
                    : 'Fechamento não configurado'}
                  {' · '}
                  {account.due_day
                    ? `vence dia ${account.due_day}`
                    : 'vencimento não configurado'}
                </p>
              </div>
              <StatusBadge
                status={account.is_active ? 'active' : 'inactive'}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onEditAccount}
            >
              <Pencil size={15} aria-hidden="true" />
              Editar conta de crédito
            </Button>
          </section>

          <section aria-labelledby="credit-cards-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 id="credit-cards-heading" className="text-sm font-medium">
                Cartões
              </h3>
              {listAddAction.showToolbarAction && (
                <ListAddToolbarButton
                  label="Adicionar cartão"
                  onClick={onAddCard}
                  disabled={isSaving}
                />
              )}
            </div>

            {actionError && (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            )}

            {accountCards.length > 0 ? (
              <div
                ref={listAddAction.viewportRef}
                role="region"
                aria-label="Lista de cartões"
                tabIndex={0}
                className="h-[min(35dvh,16rem)] overflow-y-auto overscroll-contain"
              >
                <div ref={listAddAction.contentRef}>
                  <ul className="space-y-2">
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
                          onClick={() => onEditCard(card)}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {card.name || 'Cartão'}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              Final {card.last_four_digits}
                            </span>
                          </span>
                          <StatusBadge
                            status={card.is_active ? 'active' : 'inactive'}
                          />
                        </Button>
                        <Switch
                          aria-label={`Cartão ${card.name ?? card.last_four_digits} ativo`}
                          checked={card.is_active}
                          disabled={isSaving}
                          onCheckedChange={(checked) =>
                            onToggleCardActive(card, checked)
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
                {listAddAction.showInlineAction && (
                  <ul className="mt-2">
                    <InlineListAddAction
                      label="Adicionar cartão"
                      onClick={onAddCard}
                      disabled={isSaving}
                    />
                  </ul>
                )}
              </div>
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
        </div>
      )}
    </Dialog>
  )
}
