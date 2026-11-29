import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyListAction } from '@/components/ui/empty-list-action'
import {
  ListAddToolbarButton,
} from '@/components/ui/list-add-actions'
import { Tabs } from '@/components/ui/tabs'
import { Tooltip } from '@/components/ui/tooltip'
import { useListAddPlacement } from '@/components/ui/use-list-add-placement'
import {
  BankAccountList,
  CardAccountList,
} from '@/features/accounts/components/account-lists'
import { BankAccountFormDialog } from '@/features/accounts/components/bank-account-form-dialog'
import { CardAccountDetailsDialog } from '@/features/accounts/components/card-account-details-dialog'
import { CardAccountFormDialog } from '@/features/accounts/components/card-account-form-dialog'
import { CreditCardFormDialog } from '@/features/accounts/components/credit-card-form-dialog'
import { uploadedBankLogoKey } from '@/features/accounts/account-utils'
import {
  type BankAccountFormValues,
  type CardAccountFormValues,
  type CreditCardFormValues,
} from '@/features/accounts/account-form-schemas'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import {
  getBankAccountOrderUpdates,
  getOrderedBankAccounts,
} from '@/features/accounts/bank-account-ordering'
import type {
  BankAccount,
  BankAccountInput,
  CardAccount,
  CardAccountInput,
  CreditCard,
  CreditCardInput,
} from '@/features/accounts/accounts-service'

type AccountsManagerProps = {
  userId: string
}

type AccountSection = 'bank' | 'credit'

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}

export function AccountsManager({ userId }: AccountsManagerProps) {
  const accountsQuery = useAccounts(userId)
  const [activeSection, setActiveSection] = useState<AccountSection>('bank')
  const [editingBankAccount, setEditingBankAccount] =
    useState<BankAccount | null>(null)
  const [isBankFormOpen, setIsBankFormOpen] = useState(false)
  const [editingCardAccount, setEditingCardAccount] =
    useState<CardAccount | null>(null)
  const [isCardAccountFormOpen, setIsCardAccountFormOpen] = useState(false)
  const [selectedCardAccountId, setSelectedCardAccountId] = useState<
    string | null
  >(null)
  const [editingCreditCard, setEditingCreditCard] =
    useState<CreditCard | null>(null)
  const [isCreditCardFormOpen, setIsCreditCardFormOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [draggedBankAccountId, setDraggedBankAccountId] =
    useState<string | null>(null)
  const [bankAccountDropTargetId, setBankAccountDropTargetId] =
    useState<string | null>(null)
  const draggedBankAccountIdRef = useRef<string | null>(null)

  const bankAccounts = accountsQuery.data?.bankAccounts ?? []
  const cardAccounts = accountsQuery.data?.cardAccounts ?? []
  const creditCards = accountsQuery.data?.creditCards ?? []
  const orderedBankAccounts = getOrderedBankAccounts(bankAccounts)
  const canUseCreditAccounts = bankAccounts.length > 0
  const isBankSection = activeSection === 'bank'
  const currentItemCount = isBankSection
    ? bankAccounts.length
    : cardAccounts.length
  const listAddAction = useListAddPlacement(
    currentItemCount,
    Boolean(accountsQuery.data) &&
      !accountsQuery.isPending &&
      !accountsQuery.isError,
    activeSection,
  )
  const selectedCardAccount =
    cardAccounts.find((account) => account.id === selectedCardAccountId) ?? null

  function openCreateBankAccount() {
    setEditingBankAccount(null)
    setIsBankFormOpen(true)
  }

  function openEditBankAccount(account: BankAccount) {
    setEditingBankAccount(account)
    setIsBankFormOpen(true)
  }

  async function saveBankAccount(
    values: BankAccountFormValues,
    logoFile: File | null,
  ) {
    setActionError(null)
    const keepsUploadedLogo =
      values.image_key === uploadedBankLogoKey &&
      editingBankAccount?.image_source === 'upload'
    const keepsExistingLogoDuringUpload =
      logoFile !== null && editingBankAccount !== null
    const input: BankAccountInput = {
      name: values.name.trim(),
      bank_name: values.bank_name.trim() || null,
      account_type: values.account_type,
      initial_balance: Number(values.initial_balance),
      initial_balance_date: values.initial_balance_date,
      color: values.color || null,
      image_source: keepsExistingLogoDuringUpload
        ? editingBankAccount.image_source
        : keepsUploadedLogo
          ? editingBankAccount.image_source
          : values.image_key && values.image_key !== uploadedBankLogoKey
            ? 'catalog'
            : null,
      image_key: keepsExistingLogoDuringUpload
        ? editingBankAccount.image_key
        : keepsUploadedLogo
          ? editingBankAccount.image_key
          : values.image_key && values.image_key !== uploadedBankLogoKey
            ? values.image_key
            : null,
      image_path: keepsExistingLogoDuringUpload
        ? editingBankAccount.image_path
        : keepsUploadedLogo
          ? editingBankAccount.image_path
          : null,
      is_active: values.is_active,
      sort_order:
        editingBankAccount?.sort_order ??
        (Math.max(
          0,
          ...bankAccounts
            .filter((account) => account.is_active === values.is_active)
            .map((account) => account.sort_order),
        ) +
          10),
    }

    const previousImagePath =
      editingBankAccount?.image_source === 'upload'
        ? editingBankAccount.image_path
        : null
    let savedAccount = editingBankAccount
      ? await accountsQuery.updateBankAccount(editingBankAccount.id, input)
      : await accountsQuery.createBankAccount(input)

    if (logoFile) {
      if (!editingBankAccount) {
        setEditingBankAccount(savedAccount)
      }

      const newImagePath = await accountsQuery.uploadBankAccountImage(
        savedAccount.id,
        logoFile,
      )

      try {
        savedAccount = await accountsQuery.updateBankAccount(savedAccount.id, {
          image_source: 'upload',
          image_key: null,
          image_path: newImagePath,
        })
      } catch (error) {
        try {
          await accountsQuery.deleteBankAccountImage(newImagePath)
        } catch (cleanupError) {
          throw new Error(
            `${getErrorMessage(error)} O arquivo enviado também não pôde ser removido: ${getErrorMessage(cleanupError)}`,
          )
        }
        throw error
      }
    }

    if (
      previousImagePath &&
      previousImagePath !== savedAccount.image_path
    ) {
      try {
        await accountsQuery.deleteBankAccountImage(previousImagePath)
      } catch (error) {
        setActionError(
          `A conta foi salva, mas a logo anterior não pôde ser removida: ${getErrorMessage(error)}`,
        )
      }
    }
  }

  async function moveBankAccount(sourceId: string, targetId: string) {
    const updates = getBankAccountOrderUpdates(
      bankAccounts,
      sourceId,
      targetId,
    )
    if (updates.length === 0) {
      return
    }

    setActionError(null)
    try {
      await accountsQuery.reorderBankAccounts(updates)
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  function handleBankAccountDragStart(
    account: BankAccount,
    event: DragEvent<HTMLButtonElement>,
  ) {
    draggedBankAccountIdRef.current = account.id
    setDraggedBankAccountId(account.id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', account.id)
  }

  function handleBankAccountDragOver(
    account: BankAccount,
    event: DragEvent<HTMLButtonElement>,
  ) {
    const dragged = bankAccounts.find(
      (item) => item.id === draggedBankAccountIdRef.current,
    )
    if (!dragged || dragged.is_active !== account.is_active) {
      event.dataTransfer.dropEffect = 'none'
      return
    }

    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setBankAccountDropTargetId(account.id)
  }

  function handleBankAccountDrop(
    account: BankAccount,
    event: DragEvent<HTMLButtonElement>,
  ) {
    event.preventDefault()
    const sourceId = draggedBankAccountIdRef.current
    if (sourceId && sourceId !== account.id) {
      void moveBankAccount(sourceId, account.id)
    }
    setBankAccountDropTargetId(null)
  }

  function handleBankAccountDragEnd() {
    draggedBankAccountIdRef.current = null
    setDraggedBankAccountId(null)
    setBankAccountDropTargetId(null)
  }

  function handleBankAccountKeyDown(
    account: BankAccount,
    event: KeyboardEvent<HTMLButtonElement>,
  ) {
    if (
      !event.altKey ||
      (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
    ) {
      return
    }

    const sameStatus = orderedBankAccounts.filter(
      (item) => item.is_active === account.is_active,
    )
    const currentIndex = sameStatus.findIndex((item) => item.id === account.id)
    const target =
      sameStatus[currentIndex + (event.key === 'ArrowDown' ? 1 : -1)]
    if (target) {
      event.preventDefault()
      void moveBankAccount(account.id, target.id)
    }
  }

  function openCreateCardAccount() {
    setEditingCardAccount(null)
    setIsCardAccountFormOpen(true)
  }

  function openEditCardAccount(account: CardAccount) {
    setEditingCardAccount(account)
    setIsCardAccountFormOpen(true)
  }

  async function saveCardAccount(values: CardAccountFormValues) {
    const linkedBankAccount = bankAccounts.find(
      (bankAccount) => bankAccount.id === values.bank_account_id,
    )
    if (!linkedBankAccount) {
      throw new Error('Selecione uma conta bancária válida.')
    }

    const input: CardAccountInput = {
      name: values.name.trim(),
      bank_account_id: linkedBankAccount.id,
      institution_name: linkedBankAccount.bank_name || linkedBankAccount.name,
      credit_limit: values.credit_limit === '' ? null : Number(values.credit_limit),
      closing_day: values.closing_day === '' ? null : Number(values.closing_day),
      due_day: values.due_day === '' ? null : Number(values.due_day),
      is_active: values.is_active,
    }

    if (editingCardAccount) {
      await accountsQuery.updateCardAccount(editingCardAccount.id, input)
    } else {
      await accountsQuery.createCardAccount(input)
    }
  }

  async function toggleCardAccount(
    account: CardAccount,
    isActive: boolean,
  ) {
    setActionError(null)
    try {
      await accountsQuery.updateCardAccount(account.id, {
        is_active: isActive,
      })
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  function openCreateCreditCard() {
    setEditingCreditCard(null)
    setIsCreditCardFormOpen(true)
  }

  function openEditCreditCard(card: CreditCard) {
    setEditingCreditCard(card)
    setIsCreditCardFormOpen(true)
  }

  async function saveCreditCard(values: CreditCardFormValues) {
    if (!selectedCardAccountId) {
      throw new Error('Selecione uma conta de crédito para este cartão.')
    }

    if (editingCreditCard) {
      await accountsQuery.updateCreditCard(editingCreditCard.id, {
        name: values.name.trim() || null,
        last_four_digits: values.last_four_digits,
        is_active: values.is_active,
      })
      return
    }

    const input: CreditCardInput = {
      card_account_id: selectedCardAccountId,
      name: values.name.trim() || null,
      last_four_digits: values.last_four_digits,
      is_active: values.is_active,
    }
    await accountsQuery.createCreditCard(input)
  }

  async function toggleCreditCard(card: CreditCard, isActive: boolean) {
    setActionError(null)
    try {
      await accountsQuery.updateCreditCard(card.id, {
        is_active: isActive,
      })
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  if (accountsQuery.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando contas...
      </p>
    )
  }

  if (accountsQuery.isError) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-destructive">
          {getErrorMessage(accountsQuery.error)}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => accountsQuery.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  const isCurrentSectionEmpty = currentItemCount === 0

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 w-full shrink-0 items-end">
          <Tabs
            ariaLabel="Tipo de conta"
            idPrefix="account-tab"
            panelId="account-tab-panel"
            options={[
              { value: 'bank', label: 'Bancárias' },
              {
                value: 'credit',
                label: 'Crédito',
                disabled: !canUseCreditAccounts,
                disabledReason:
                  'Para cadastrar uma conta de crédito, primeiro adicione uma conta bancária.',
              },
            ]}
            value={activeSection}
            onValueChange={setActiveSection}
          />
          {(listAddAction.showToolbarAction ||
            (isBankSection && bankAccounts.length > 1)) && (
            <div
              role="group"
              aria-label="Ações de contas"
              className="ml-auto flex shrink-0 items-center gap-1 self-center"
            >
              {isBankSection && bankAccounts.length > 1 && (
                <Tooltip
                  type="Information"
                  content="Arraste as contas para alterar a ordem. No teclado, use Alt + seta para cima ou para baixo."
                />
              )}
              {listAddAction.showToolbarAction && (
                <ListAddToolbarButton
                  label={
                    isBankSection
                      ? 'Nova conta bancária'
                      : 'Nova conta de crédito'
                  }
                  onClick={
                    isBankSection
                      ? openCreateBankAccount
                      : openCreateCardAccount
                  }
                  disabled={accountsQuery.isSaving}
                />
              )}
            </div>
          )}
        </div>

        <section
          id="account-tab-panel"
          role="tabpanel"
          aria-labelledby={`account-tab-${activeSection}`}
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-b-md rounded-tr-md bg-muted/40"
        >
          {actionError && (
            <p
              role="alert"
              className="shrink-0 px-3 pt-3 text-sm text-destructive sm:px-4 sm:pt-4"
            >
              {actionError}
            </p>
          )}

          <div
            ref={listAddAction.viewportRef}
            role="region"
            aria-label={
              isBankSection
                ? 'Lista de contas bancárias'
                : 'Lista de contas de crédito'
            }
            tabIndex={0}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pt-5 outline-none sm:p-4 sm:pt-6"
          >
            {isCurrentSectionEmpty ? (
              <ul className="space-y-1">
                <EmptyListAction
                  label={
                    isBankSection
                      ? 'Clique para adicionar a primeira conta bancária'
                      : 'Clique para adicionar a primeira conta de crédito'
                  }
                  onClick={
                    isBankSection
                      ? openCreateBankAccount
                      : openCreateCardAccount
                  }
                  disabled={accountsQuery.isSaving}
                />
              </ul>
            ) : isBankSection ? (
              <BankAccountList
                accounts={orderedBankAccounts}
                userId={userId}
                isSaving={accountsQuery.isSaving}
                contentRef={listAddAction.contentRef}
                showInlineAddAction={listAddAction.showInlineAction}
                addActionLabel="Adicionar conta bancária"
                onEdit={openEditBankAccount}
                onAdd={openCreateBankAccount}
                draggedAccountId={draggedBankAccountId}
                dropTargetId={bankAccountDropTargetId}
                onDragStart={handleBankAccountDragStart}
                onDragOver={handleBankAccountDragOver}
                onDrop={handleBankAccountDrop}
                onDragEnd={handleBankAccountDragEnd}
                onKeyDown={handleBankAccountKeyDown}
              />
            ) : (
              <CardAccountList
                accounts={cardAccounts}
                cards={creditCards}
                isSaving={accountsQuery.isSaving}
                contentRef={listAddAction.contentRef}
                showInlineAddAction={listAddAction.showInlineAction}
                addActionLabel="Adicionar conta de crédito"
                onOpen={(account) => setSelectedCardAccountId(account.id)}
                onAdd={openCreateCardAccount}
                onToggleActive={toggleCardAccount}
              />
            )}
          </div>
        </section>
      </div>

      {isBankFormOpen && (
        <BankAccountFormDialog
          open={isBankFormOpen}
          account={editingBankAccount}
          userId={userId}
          isSaving={accountsQuery.isSaving}
          onOpenChange={(open) => {
            setIsBankFormOpen(open)
            if (!open) {
              setEditingBankAccount(null)
            }
          }}
          onSave={saveBankAccount}
        />
      )}

      {isCardAccountFormOpen && (
        <CardAccountFormDialog
          open={isCardAccountFormOpen}
          account={editingCardAccount}
          bankAccounts={bankAccounts}
          userId={userId}
          isSaving={accountsQuery.isSaving}
          onOpenChange={(open) => {
            setIsCardAccountFormOpen(open)
            if (!open) {
              setEditingCardAccount(null)
            }
          }}
          onSave={saveCardAccount}
        />
      )}

      <CardAccountDetailsDialog
        account={selectedCardAccount}
        cards={creditCards}
        isSaving={accountsQuery.isSaving}
        actionError={actionError}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedCardAccountId(null)
            setActionError(null)
          }
        }}
        onEditAccount={() => {
          if (selectedCardAccount) {
            openEditCardAccount(selectedCardAccount)
          }
        }}
        onAddCard={openCreateCreditCard}
        onEditCard={openEditCreditCard}
        onToggleCardActive={toggleCreditCard}
      />

      {isCreditCardFormOpen && (
        <CreditCardFormDialog
          open={isCreditCardFormOpen}
          card={editingCreditCard}
          isSaving={accountsQuery.isSaving}
          onOpenChange={(open) => {
            setIsCreditCardFormOpen(open)
            if (!open) {
              setEditingCreditCard(null)
            }
          }}
          onSave={saveCreditCard}
        />
      )}
    </div>
  )
}
