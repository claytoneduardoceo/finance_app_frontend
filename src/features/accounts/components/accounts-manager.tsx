import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { FileUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyListAction } from '@/components/ui/empty-list-action'
import {
  ListAddToolbarButton,
} from '@/components/ui/list-add-actions'
import { Dialog } from '@/components/ui/dialog'
import { Tabs } from '@/components/ui/tabs'
import { Tooltip } from '@/components/ui/tooltip'
import { useListAddPlacement } from '@/components/ui/use-list-add-placement'
import {
  BankAccountList,
  CardAccountList,
} from '@/features/accounts/components/account-lists'
import { BankAccountFormDialog } from '@/features/accounts/components/bank-account-form-dialog'
import { BankAccountCardsDialog } from '@/features/accounts/components/bank-account-cards-dialog'
import { BankCardFormDialog } from '@/features/accounts/components/bank-card-form-dialog'
import { CardAccountDetailsDialog } from '@/features/accounts/components/card-account-details-dialog'
import { CardAccountFormDialog } from '@/features/accounts/components/card-account-form-dialog'
import { AccountCreationChoiceDialog } from '@/features/accounts/onboarding/components/account-creation-choice-dialog'
import { AccountOnboardingWizard } from '@/features/accounts/onboarding/components/account-onboarding-wizard'
import { CreditAccountImportDialog } from '@/features/accounts/onboarding/components/credit-account-import-dialog'
import { PendingAccountOnboardingList } from '@/features/accounts/onboarding/components/pending-account-onboarding-list'
import {
  isCreditImportDraft,
  type AccountOnboardingDraft,
} from '@/features/accounts/onboarding/account-onboarding-service'
import { useAccountOnboardingDrafts } from '@/features/accounts/onboarding/use-account-onboarding-drafts'
import { uploadedBankLogoKey } from '@/features/accounts/account-utils'
import {
  type BankAccountFormValues,
  type CardAccountFormValues,
  type BankCardFormValues,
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
  BankCard,
  BankCardInput,
} from '@/features/accounts/accounts-service'
import { getScheduleRule } from '@/features/transactions/transaction-recurrence'

type AccountsManagerProps = {
  userId: string
  scope?: 'regular' | 'benefits'
  onManageCredits?: (account: BankAccount) => void
  accountBalances?: Record<string, number>
  initialAction?: AccountsManagerAction
}

type AccountSection = 'bank' | 'credit'

export type AccountsManagerAction =
  | 'create-credit-account'
  | 'import-credit-account'

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível concluir a operação.'
}

export function AccountsManager({
  userId,
  scope = 'regular',
  onManageCredits,
  accountBalances,
  initialAction,
}: AccountsManagerProps) {
  const accountsQuery = useAccounts(userId)
  const onboardingDraftsQuery = useAccountOnboardingDrafts(
    userId,
    scope === 'regular',
  )
  const [activeSection, setActiveSection] = useState<AccountSection>(
    initialAction ? 'credit' : 'bank',
  )
  const [editingBankAccount, setEditingBankAccount] =
    useState<BankAccount | null>(null)
  const [isBankFormOpen, setIsBankFormOpen] = useState(false)
  const [isBankCreationChoiceOpen, setIsBankCreationChoiceOpen] =
    useState(false)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false)
  const [onboardingDraft, setOnboardingDraft] =
    useState<AccountOnboardingDraft | null>(null)
  const [draftToRemove, setDraftToRemove] =
    useState<AccountOnboardingDraft | null>(null)
  const [draftActionError, setDraftActionError] = useState<string | null>(null)
  const [editingCardAccount, setEditingCardAccount] =
    useState<CardAccount | null>(null)
  const [isCardAccountFormOpen, setIsCardAccountFormOpen] = useState(false)
  const [hasDismissedInitialCreditForm, setHasDismissedInitialCreditForm] =
    useState(false)
  const [isCreditImportOpen, setIsCreditImportOpen] = useState(
    initialAction === 'import-credit-account',
  )
  const [creditImportDraft, setCreditImportDraft] =
    useState<AccountOnboardingDraft | null>(null)
  const [selectedCardAccountId, setSelectedCardAccountId] = useState<
    string | null
  >(null)
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<
    string | null
  >(null)
  const [editingBankCard, setEditingBankCard] = useState<BankCard | null>(null)
  const [isBankCardFormOpen, setIsBankCardFormOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [draggedBankAccountId, setDraggedBankAccountId] =
    useState<string | null>(null)
  const [bankAccountDropTargetId, setBankAccountDropTargetId] =
    useState<string | null>(null)
  const draggedBankAccountIdRef = useRef<string | null>(null)

  const bankAccounts = (accountsQuery.data?.bankAccounts ?? []).filter(
    (account) =>
      scope === 'benefits'
        ? account.account_type === 'benefits'
        : account.account_type !== 'benefits',
  )
  const bankAccountIds = new Set(bankAccounts.map((account) => account.id))
  const cardAccounts = (accountsQuery.data?.cardAccounts ?? []).filter(
    (account) =>
      scope === 'regular' &&
      (account.bank_account_id === null ||
        bankAccountIds.has(account.bank_account_id)),
  )
  const bankCards = (accountsQuery.data?.bankCards ?? []).filter((card) =>
    bankAccountIds.has(card.bank_account_id),
  )
  const orderedBankAccounts = getOrderedBankAccounts(bankAccounts)
  const canUseCreditAccounts = scope !== 'benefits'
  const isBankSection = activeSection === 'bank'
  const showCreditImportAction =
    scope === 'regular' && activeSection === 'credit'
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
  const selectedBankAccount =
    bankAccounts.find((account) => account.id === selectedBankAccountId) ?? null
  const selectedAccountHasCredit = selectedBankAccount
    ? cardAccounts.some(
        (account) =>
          account.bank_account_id === selectedBankAccount.id &&
          account.is_active,
      )
    : false
  const showInitialCreditForm =
    initialAction === 'create-credit-account' &&
    accountsQuery.data !== undefined &&
    !hasDismissedInitialCreditForm

  function openCreateBankAccount() {
    setEditingBankAccount(null)
    if (scope === 'benefits') {
      setIsBankFormOpen(true)
      return
    }
    setIsBankCreationChoiceOpen(true)
  }

  function openManualBankAccountForm() {
    setIsBankCreationChoiceOpen(false)
    setEditingBankAccount(null)
    setIsBankFormOpen(true)
  }

  function openAccountOnboarding(draft: AccountOnboardingDraft | null = null) {
    setIsBankCreationChoiceOpen(false)
    setOnboardingDraft(draft)
    setIsOnboardingOpen(true)
  }

  function closeAccountOnboarding() {
    setIsOnboardingOpen(false)
    setOnboardingDraft(null)
  }

  function openCreditImport(draft: AccountOnboardingDraft | null = null) {
    setIsBankCreationChoiceOpen(false)
    setActiveSection('credit')
    setCreditImportDraft(draft)
    setIsCreditImportOpen(true)
  }

  function closeCreditImport() {
    setIsCreditImportOpen(false)
    setCreditImportDraft(null)
  }

  function resumeOnboardingDraft(draft: AccountOnboardingDraft) {
    if (isCreditImportDraft(draft)) {
      openCreditImport(draft)
      return
    }
    openAccountOnboarding(draft)
  }

  async function removeOnboardingDraft() {
    if (!draftToRemove || onboardingDraftsQuery.isDeleting) return

    setDraftActionError(null)
    try {
      await onboardingDraftsQuery.deleteDraft(draftToRemove.id)
      setDraftToRemove(null)
    } catch (error) {
      setDraftActionError(getErrorMessage(error))
    }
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
      account_type:
        scope === 'benefits' ? 'benefits' : values.account_type,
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
      payment_methods:
        scope === 'benefits' ? ['benefit_card'] : values.payment_methods,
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
    const linkedBankAccount = values.bank_account_id
      ? bankAccounts.find(
          (bankAccount) => bankAccount.id === values.bank_account_id,
        )
      : null
    if (values.bank_account_id && !linkedBankAccount) {
      throw new Error('Selecione uma conta bancária válida.')
    }

    const totalLimit =
      values.credit_limit === '' ? null : Number(values.credit_limit)
    const input: CardAccountInput = {
      name: values.name.trim(),
      bank_account_id: linkedBankAccount?.id ?? null,
      institution_name: values.institution_name.trim(),
      credit_limit: totalLimit,
      current_limit:
        values.current_limit === ''
          ? totalLimit
          : Number(values.current_limit),
      closing_day: values.closing_day === '' ? null : Number(values.closing_day),
      due_day: values.due_day === '' ? null : Number(values.due_day),
      due_date_rule: getScheduleRule(values),
      is_active: values.is_active,
      settings: {
        budget: {
          visible: values.visible_in_budget,
        },
      },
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

  function openBankAccountCards(account: BankAccount) {
    setActionError(null)
    setSelectedBankAccountId(account.id)
  }

  function openCreateBankCard() {
    setEditingBankCard(null)
    setIsBankCardFormOpen(true)
  }

  function openEditBankCard(card: BankCard) {
    setEditingBankCard(card)
    setIsBankCardFormOpen(true)
  }

  async function saveBankCard(values: BankCardFormValues) {
    if (!selectedBankAccount) {
      throw new Error('Selecione uma conta bancária para este cartão.')
    }

    if (editingBankCard) {
      await accountsQuery.updateBankCard(editingBankCard.id, {
        name: values.name.trim() || null,
        last_four_digits: values.last_four_digits,
        payment_methods:
          selectedBankAccount.account_type === 'benefits'
            ? ['benefit_card']
            : values.payment_methods,
        is_active: values.is_active,
      })
      return
    }

    const input: BankCardInput = {
      bank_account_id: selectedBankAccount.id,
      name: values.name.trim() || null,
      last_four_digits: values.last_four_digits,
      payment_methods:
        selectedBankAccount.account_type === 'benefits'
          ? ['benefit_card']
          : values.payment_methods,
      is_active: values.is_active,
    }
    await accountsQuery.createBankCard(input)
  }

  async function toggleBankCard(card: BankCard, isActive: boolean) {
    setActionError(null)
    try {
      await accountsQuery.updateBankCard(card.id, {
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
          {scope === 'benefits' ? (
            <h2 className="pb-2 text-sm font-medium">Contas de benefícios</h2>
          ) : (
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
          )}
          {(listAddAction.showToolbarAction ||
            (isBankSection && bankAccounts.length > 1) ||
            showCreditImportAction) && (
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
              {showCreditImportAction && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 px-2 sm:px-3"
                  aria-label="Importar crédito"
                  title="Importar crédito"
                  onClick={() => openCreditImport()}
                  disabled={accountsQuery.isSaving}
                >
                  <FileUp size={16} aria-hidden="true" />
                  <span className="hidden sm:inline">Importar crédito</span>
                </Button>
              )}
              {listAddAction.showToolbarAction && (
                <ListAddToolbarButton
                  label={
                    isBankSection
                      ? scope === 'benefits'
                        ? 'Nova conta de benefícios'
                        : 'Nova conta bancária'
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
          role={scope === 'benefits' ? undefined : 'tabpanel'}
          aria-labelledby={
            scope === 'benefits'
              ? undefined
              : `account-tab-${activeSection}`
          }
          aria-label={scope === 'benefits' ? 'Contas de benefícios' : undefined}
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
                ? scope === 'benefits'
                  ? 'Lista de contas de benefícios'
                  : 'Lista de contas bancárias'
                : 'Lista de contas de crédito'
            }
            tabIndex={0}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 pt-5 outline-none sm:p-4 sm:pt-6"
          >
            {scope === 'regular' &&
              onboardingDraftsQuery.isError && (
                <div className="space-y-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                  <p role="alert" className="text-sm text-destructive">
                    Não foi possível carregar as importações em andamento.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void onboardingDraftsQuery.refetch()}
                  >
                    Tentar novamente
                  </Button>
                </div>
              )}
            {scope === 'regular' &&
              !onboardingDraftsQuery.isError &&
              onboardingDraftsQuery.data && (
                <PendingAccountOnboardingList
                  drafts={onboardingDraftsQuery.data.filter(
                    (draft) => {
                      if (isCreditImportDraft(draft)) {
                        return isBankSection ? !canUseCreditAccounts : true
                      }
                      return isBankSection
                    },
                  )}
                  isRemoving={onboardingDraftsQuery.isDeleting}
                  onResume={resumeOnboardingDraft}
                  onRemove={(draft) => {
                    setDraftActionError(null)
                    setDraftToRemove(draft)
                  }}
                />
              )}
            {isCurrentSectionEmpty ? (
              <ul className="space-y-1">
                <EmptyListAction
                  label={
                    isBankSection
                      ? scope === 'benefits'
                        ? 'Clique para adicionar a primeira conta de benefícios'
                        : 'Clique para adicionar a primeira conta bancária'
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
                addActionLabel={
                  scope === 'benefits'
                    ? 'Adicionar conta de benefícios'
                    : 'Adicionar conta bancária'
                }
                additionalActionLabel={
                  scope === 'benefits' && onManageCredits
                    ? 'Créditos'
                    : undefined
                }
                onAdditionalAction={onManageCredits}
                accountBalances={accountBalances}
                onEdit={openEditBankAccount}
                onManageCards={openBankAccountCards}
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
          fixedAccountType={
            scope === 'benefits' ? 'benefits' : undefined
          }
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

      {(isCardAccountFormOpen || showInitialCreditForm) && (
        <CardAccountFormDialog
          open={isCardAccountFormOpen || showInitialCreditForm}
          account={editingCardAccount}
          bankAccounts={bankAccounts}
          userId={userId}
          isSaving={accountsQuery.isSaving}
          onOpenChange={(open) => {
            setIsCardAccountFormOpen(open)
            if (!open) {
              setEditingCardAccount(null)
              setHasDismissedInitialCreditForm(true)
            }
          }}
          onSave={saveCardAccount}
        />
      )}

      {isCreditImportOpen && (
        <CreditAccountImportDialog
          key={creditImportDraft?.id ?? 'new'}
          userId={userId}
          bankAccounts={bankAccounts}
          draft={creditImportDraft}
          onClose={closeCreditImport}
        />
      )}

      <CardAccountDetailsDialog
        account={selectedCardAccount}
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
      />

      <BankAccountCardsDialog
        account={selectedBankAccount}
        cards={bankCards}
        isSaving={accountsQuery.isSaving}
        actionError={actionError}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedBankAccountId(null)
            setActionError(null)
          }
        }}
        onAddCard={openCreateBankCard}
        onEditCard={openEditBankCard}
        onToggleCardActive={toggleBankCard}
      />

      {isBankCardFormOpen && selectedBankAccount && (
        <BankCardFormDialog
          open={isBankCardFormOpen}
          account={selectedBankAccount}
          card={editingBankCard}
          hasCreditAccount={selectedAccountHasCredit}
          isSaving={accountsQuery.isSaving}
          onOpenChange={(open) => {
            setIsBankCardFormOpen(open)
            if (!open) {
              setEditingBankCard(null)
            }
          }}
          onSave={saveBankCard}
        />
      )}

      {scope === 'regular' && (
        <>
          <AccountCreationChoiceDialog
            open={isBankCreationChoiceOpen}
            onOpenChange={setIsBankCreationChoiceOpen}
            onImport={() => openAccountOnboarding()}
            onImportCredit={() => openCreditImport()}
            onForm={openManualBankAccountForm}
          />
          {isOnboardingOpen && (
            <AccountOnboardingWizard
              key={onboardingDraft?.id ?? 'new'}
              userId={userId}
              draft={onboardingDraft}
              onClose={closeAccountOnboarding}
            />
          )}
          <Dialog
            open={draftToRemove !== null}
            title="Remover rascunho?"
            onOpenChange={(open) => {
              if (!open && !onboardingDraftsQuery.isDeleting) {
                setDraftToRemove(null)
                setDraftActionError(null)
              }
            }}
            size="compact"
          >
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Os dados e o progresso desta importação serão removidos.
                Nenhuma conta financeira foi criada.
              </p>
              {draftActionError && (
                <p role="alert" className="text-sm text-destructive">
                  {draftActionError}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setDraftToRemove(null)}
                  disabled={onboardingDraftsQuery.isDeleting}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => void removeOnboardingDraft()}
                  disabled={onboardingDraftsQuery.isDeleting}
                >
                  {onboardingDraftsQuery.isDeleting ? 'Removendo...' : 'Remover'}
                </Button>
              </div>
            </div>
          </Dialog>
        </>
      )}
    </div>
  )
}
