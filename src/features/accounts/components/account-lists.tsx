import type { DragEvent, KeyboardEvent, Ref } from 'react'
import { Button } from '@/components/ui/button'
import { InlineListAddAction } from '@/components/ui/list-add-actions'
import { StatusBadge } from '@/components/ui/status-badge'
import { SwitchField } from '@/components/ui/switch-field'
import { ImageOff } from 'lucide-react'
import { getBankLogoAsset } from '@/assets/banks/catalog'
import {
  formatCurrency,
  formatDate,
  getBankAccountTypeLabel,
} from '@/features/accounts/account-utils'
import type {
  BankAccount,
  CardAccount,
} from '@/features/accounts/accounts-service'
import { useBankAccountImageUrl } from '@/features/accounts/hooks/use-bank-account-image-url'

type BankAccountListProps = {
  accounts: BankAccount[]
  userId: string
  isSaving: boolean
  contentRef: Ref<HTMLUListElement>
  showInlineAddAction: boolean
  addActionLabel: string
  additionalActionLabel?: string
  onAdditionalAction?: (account: BankAccount) => void
  accountBalances?: Record<string, number>
  onEdit: (account: BankAccount) => void
  onManageCards: (account: BankAccount) => void
  onAdd: () => void
  draggedAccountId: string | null
  dropTargetId: string | null
  onDragStart: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDragOver: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDrop: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
  onKeyDown: (account: BankAccount, event: KeyboardEvent<HTMLButtonElement>) => void
}

export function BankAccountList({
  accounts,
  userId,
  isSaving,
  contentRef,
  showInlineAddAction,
  addActionLabel,
  additionalActionLabel,
  onAdditionalAction,
  accountBalances,
  onEdit,
  onManageCards,
  onAdd,
  draggedAccountId,
  dropTargetId,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onKeyDown,
}: BankAccountListProps) {
  return (
    <div className="space-y-2">
      <ul ref={contentRef} className="space-y-2">
        {accounts.map((account) => (
          <BankAccountListItem
            key={account.id}
            account={account}
            userId={userId}
            isSaving={isSaving}
            currentBalance={accountBalances?.[account.id]}
            onEdit={onEdit}
            onManageCards={onManageCards}
            additionalActionLabel={additionalActionLabel}
            onAdditionalAction={onAdditionalAction}
            isDragging={draggedAccountId === account.id}
            isDropTarget={dropTargetId === account.id}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onDragEnd={onDragEnd}
            onKeyDown={onKeyDown}
          />
        ))}
      </ul>
      {showInlineAddAction && (
        <ul>
          <InlineListAddAction
            label={addActionLabel}
            onClick={onAdd}
            disabled={isSaving}
          />
        </ul>
      )}
    </div>
  )
}

type BankAccountListItemProps = {
  account: BankAccount
  userId: string
  isSaving: boolean
  currentBalance?: number
  additionalActionLabel?: string
  onAdditionalAction?: (account: BankAccount) => void
  isDragging: boolean
  isDropTarget: boolean
  onEdit: (account: BankAccount) => void
  onManageCards: (account: BankAccount) => void
  onDragStart: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDragOver: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDrop: (account: BankAccount, event: DragEvent<HTMLButtonElement>) => void
  onDragEnd: () => void
  onKeyDown: (account: BankAccount, event: KeyboardEvent<HTMLButtonElement>) => void
}

function BankAccountListItem({
  account,
  userId,
  isSaving,
  currentBalance,
  additionalActionLabel,
  isDragging,
  isDropTarget,
  onEdit,
  onManageCards,
  onAdditionalAction,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onKeyDown,
}: BankAccountListItemProps) {
  const logo =
    account.image_source === 'catalog'
      ? getBankLogoAsset(account.image_key)
      : undefined
  const uploadedImageQuery = useBankAccountImageUrl(
    userId,
    account.image_source === 'upload' ? account.image_path : null,
  )

  return (
    <li
      className={`rounded-md border border-border border-l-[3px] bg-card transition-shadow hover:shadow-sm ${isDragging ? 'opacity-40' : ''} ${isDropTarget ? 'ring-2 ring-primary/30' : ''}`}
      style={{
        borderLeftColor: account.color ?? undefined,
        backgroundImage: account.color
          ? `linear-gradient(90deg, ${account.color}12 0%, transparent 42%)`
          : undefined,
      }}
    >
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          aria-label={`Editar conta bancária ${account.name}`}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          draggable={!isSaving}
          className="h-auto min-h-[3.75rem] min-w-0 flex-1 cursor-grab justify-start gap-3 rounded-md px-2.5 py-2 text-left active:cursor-grabbing"
          disabled={isSaving}
          onClick={() => onEdit(account)}
          onDragStart={(event) => onDragStart(account, event)}
          onDragOver={(event) => onDragOver(account, event)}
          onDrop={(event) => onDrop(account, event)}
          onDragEnd={onDragEnd}
          onKeyDown={(event) => onKeyDown(account, event)}
        >
          <span className="grid size-10 shrink-0 place-items-center p-1">
            {logo ? (
              <img
                src={logo.src}
                alt=""
                loading="lazy"
                className="max-h-full max-w-full"
              />
            ) : account.image_source === 'upload' &&
              uploadedImageQuery.data ? (
              <img
                src={uploadedImageQuery.data}
                alt=""
                loading="lazy"
                className="max-h-full max-w-full object-contain"
              />
            ) : account.image_source === 'upload' &&
              uploadedImageQuery.isError ? (
              <span
                role="img"
                aria-label="Logo enviada indisponível"
                title="Não foi possível carregar a logo enviada"
              >
                <ImageOff
                  size={17}
                  aria-hidden="true"
                  className="text-muted-foreground"
                />
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="size-3 rounded-full bg-primary/60"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {account.name}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {getBankAccountTypeLabel(account.account_type)}
              {' · '}
              {currentBalance === undefined
                ? `Saldo em ${formatDate(account.initial_balance_date)}`
                : 'Saldo atual'}
            </span>
          </span>
          <span className="hidden shrink-0 items-center gap-2 text-right sm:flex">
            <span className="text-sm font-medium">
              {formatCurrency(currentBalance ?? account.initial_balance)}
            </span>
            <StatusBadge status={account.is_active ? 'active' : 'inactive'} />
          </span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mr-2 shrink-0"
          disabled={isSaving}
          onClick={() => onManageCards(account)}
        >
          Cartões
        </Button>
        {additionalActionLabel && onAdditionalAction && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mr-2 shrink-0"
            disabled={isSaving}
            onClick={() => onAdditionalAction(account)}
          >
            {additionalActionLabel}
          </Button>
        )}
      </div>
    </li>
  )
}

type CardAccountListProps = {
  accounts: CardAccount[]
  isSaving: boolean
  contentRef: Ref<HTMLUListElement>
  showInlineAddAction: boolean
  addActionLabel: string
  onOpen: (account: CardAccount) => void
  onAdd: () => void
  onToggleActive: (account: CardAccount, isActive: boolean) => void
}

export function CardAccountList({
  accounts,
  isSaving,
  contentRef,
  showInlineAddAction,
  addActionLabel,
  onOpen,
  onAdd,
  onToggleActive,
}: CardAccountListProps) {
  return (
    <div className="space-y-2">
      <ul ref={contentRef} className="space-y-2">
        {accounts.map((account) => {
          return (
            <li
              key={account.id}
              className="flex min-h-[3.75rem] items-center gap-2 rounded-md border border-border bg-card px-2.5 py-2"
            >
              <Button
                type="button"
                variant="ghost"
                aria-label={`Ver conta de crédito ${account.name}`}
                className="h-auto min-h-10 min-w-0 flex-1 justify-start p-0 text-left"
                onClick={() => onOpen(account)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {account.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {account.institution_name}
                    {' · '}
                    Atual:{' '}
                    {account.current_limit === null
                      ? 'Não informado'
                      : formatCurrency(account.current_limit)}
                    {' · '}Total:{' '}
                    {account.credit_limit === null
                      ? 'Não informado'
                      : formatCurrency(account.credit_limit)}
                  </span>
                </span>
                <StatusBadge
                  status={account.is_active ? 'active' : 'inactive'}
                  className="ml-auto"
                />
              </Button>
              <SwitchField
                label={account.is_active ? 'Ativa' : 'Inativa'}
                checked={account.is_active}
                disabled={isSaving}
                className="shrink-0"
                onCheckedChange={(checked) => onToggleActive(account, checked)}
              />
            </li>
          )
        })}
      </ul>
      {showInlineAddAction && (
        <ul>
          <InlineListAddAction
            label={addActionLabel}
            onClick={onAdd}
            disabled={isSaving}
          />
        </ul>
      )}
    </div>
  )
}
