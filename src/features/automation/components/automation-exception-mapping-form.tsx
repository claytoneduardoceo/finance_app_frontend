import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Select, type SelectOption } from '@/components/ui/select'
import { SwitchField } from '@/components/ui/switch-field'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import { BankCardOption } from '@/features/accounts/components/bank-card-option'
import {
  automationSourceLabels,
  saveAutomationExceptionRule,
  type AutomationExceptionRuleWithTargets,
  type AutomationSource,
  type AutomationTargetType,
} from '@/features/automation/automation-service'
import {
  automationDirectionOptions,
  automationMatchModeOptions,
  automationPaymentMethodOptions,
  automationTargetTypeOptions,
  buildAutomationExceptionRuleInput,
  createAutomationRuleDraft,
  createAutomationTargetDraft,
  getAvailableAutomationTargetTypes,
  type AutomationRuleDraft,
  type AutomationTargetDraft,
} from '@/features/automation/automation-exception-mapping-model'
import { getAutomationErrorMessage } from '@/features/automation/automation-utils'
import { CategorySelect } from '@/features/categories/components/category-select'
import type {
  BankAccount,
  BankCard,
} from '@/features/accounts/accounts-service'
import type { Category } from '@/features/categories/category-service'

export type AutomationExceptionTargetOptions = {
  categories: Category[]
  bankAccounts: BankAccount[]
  bankCards: BankCard[]
  cardAccounts: SelectOption[]
  commitments: SelectOption[]
}

type AutomationExceptionMappingFormProps = {
  userId: string
  rule: AutomationExceptionRuleWithTargets | null
  targetOptions: AutomationExceptionTargetOptions
  bankCards: BankCard[]
  optionsLoading: boolean
  open: boolean
  forceGlobalSource?: boolean
  initialMatchValue?: string
  onClose: () => void
}

export function AutomationExceptionMappingForm({
  userId,
  rule,
  targetOptions,
  bankCards,
  optionsLoading,
  open,
  forceGlobalSource = false,
  initialMatchValue = '',
  onClose,
}: AutomationExceptionMappingFormProps) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<AutomationRuleDraft>(() =>
    createAutomationRuleDraft(rule, initialMatchValue),
  )
  const [saveError, setSaveError] = useState<string | null>(null)
  const queryKey = ['automation-exception-rules', userId]
  const mutation = useMutation({
    mutationFn: () =>
      saveAutomationExceptionRule(
      buildAutomationExceptionRuleInput(
        forceGlobalSource ? { ...draft, source: 'all' } : draft,
        {
          ruleId: rule?.id,
          bankCards,
        },
      ),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey })
    },
  })

  function updateTarget(
    index: number,
    update: (target: AutomationTargetDraft) => AutomationTargetDraft,
  ) {
    setDraft((current) => ({
      ...current,
      targets: current.targets.map((target, targetIndex) =>
        targetIndex === index ? update(target) : target,
      ),
    }))
  }

  function updateTargetType(index: number, value: string) {
    if (!isAutomationTargetType(value)) return
    setDraft((current) => {
      const available = getAvailableAutomationTargetTypes(
        current.targets,
        index,
      )
      if (!available.some((option) => option.value === value)) return current
      return {
        ...current,
        targets: current.targets.map((target, targetIndex) =>
          targetIndex === index
            ? createAutomationTargetDraft(value)
            : target,
        ),
      }
    })
  }

  function addTarget() {
    setDraft((current) => {
      const available = getAvailableAutomationTargetTypes(current.targets)
      const defaultType =
        available.find((option) => option.value === 'category') ?? available[0]
      if (!defaultType) return current
      const targetType = defaultType.value
      if (!isAutomationTargetType(targetType)) return current
      return {
        ...current,
        targets: [...current.targets, createAutomationTargetDraft(targetType)],
      }
    })
  }

  async function handleSave() {
    setSaveError(null)
    try {
      await mutation.mutateAsync()
      onClose()
    } catch (error) {
      setSaveError(
        getAutomationErrorMessage(
          error,
          'Não foi possível salvar a regra de mapeamento.',
        ),
      )
    }
  }

  return (
    <Dialog
      open={open}
      title={rule ? 'Editar regra de mapeamento' : 'Nova regra de mapeamento'}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
      size="wide"
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="automation-map-source" label="Origem">
            {forceGlobalSource ? (
              <p className="rounded-md border border-border bg-muted/20 px-3 py-2 text-sm">
                Todas as origens — usado pelas IAs de notificações e importações
                financeiras.
              </p>
            ) : (
              <Select
                id="automation-map-source"
                value={draft.source}
                options={[
                  { value: 'all', label: 'Todas as origens' },
                  ...Object.entries(automationSourceLabels).map(
                    ([value, label]) => ({ value, label }),
                  ),
                ]}
                onValueChange={(value) =>
                  setDraft((current) => ({
                    ...current,
                    source: value === 'all' || isAutomationSource(value)
                      ? value
                      : 'all',
                  }))
                }
              />
            )}
          </FormField>
          <FormField id="automation-map-mode" label="Como comparar">
            <Select
              id="automation-map-mode"
              value={draft.matchMode}
              options={automationMatchModeOptions}
              onValueChange={(value) => {
                if (isAutomationMatchMode(value)) {
                  setDraft((current) => ({
                    ...current,
                    matchMode: value,
                  }))
                }
              }}
            />
          </FormField>
        </div>

        <FormField id="automation-map-value" label="Texto de origem">
          <Input
            id="automation-map-value"
            value={draft.matchValue}
            maxLength={200}
            placeholder="Ex.: INST BANC JOSE"
            onChange={(event) => {
              const matchValue = event.currentTarget.value
              setDraft((current) => ({
                ...current,
                matchValue,
              }))
            }}
          />
        </FormField>

        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-medium">Destinos do texto</h3>
              <p className="text-xs text-muted-foreground">
                Use no máximo um destino de cada tipo.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={
                getAvailableAutomationTargetTypes(draft.targets).length === 0
              }
              onClick={addTarget}
            >
              <Plus size={16} aria-hidden="true" />
              Adicionar destino
            </Button>
          </div>

          {draft.targets.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
              Nenhum destino adicionado.
            </p>
          ) : (
            <div className="space-y-3">
              {draft.targets.map((target, index) => (
                <TargetEditor
                  key={target.clientId}
                  target={target}
                  index={index}
                  targets={draft.targets}
                  options={targetOptions}
                  optionsLoading={optionsLoading}
                  userId={userId}
                  onTypeChange={(value) => updateTargetType(index, value)}
                  onTargetChange={(update) => updateTarget(index, update)}
                  onRemove={() =>
                    setDraft((current) => ({
                      ...current,
                      targets: current.targets.filter(
                        (_, targetIndex) => targetIndex !== index,
                      ),
                    }))
                  }
                />
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="automation-map-priority"
            label="Prioridade (menor valor primeiro)"
          >
            <Input
              id="automation-map-priority"
              type="number"
              min={1}
              max={32767}
              step={1}
              value={draft.priority}
              onChange={(event) => {
                const priority = event.currentTarget.value
                setDraft((current) => ({
                  ...current,
                  priority,
                }))
              }}
            />
          </FormField>
          <div className="flex items-end pb-1">
            <SwitchField
              id="automation-map-enabled"
              label="Regra ativa"
              checked={draft.enabled}
              onCheckedChange={(enabled) =>
                setDraft((current) => ({ ...current, enabled }))
              }
            />
          </div>
        </div>

        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível salvar: {saveError}
          </p>
        )}
        <div className="flex flex-col-reverse justify-end gap-2 border-t border-border pt-4 sm:flex-row">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={mutation.isPending || optionsLoading}
            onClick={() => void handleSave()}
          >
            {mutation.isPending ? 'Salvando...' : 'Salvar regra'}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

function TargetEditor({
  target,
  index,
  targets,
  options,
  optionsLoading,
  userId,
  onTypeChange,
  onTargetChange,
  onRemove,
}: {
  target: AutomationTargetDraft
  index: number
  targets: AutomationTargetDraft[]
  options: AutomationExceptionTargetOptions
  optionsLoading: boolean
  userId: string
  onTypeChange: (value: string) => void
  onTargetChange: (
    update: (target: AutomationTargetDraft) => AutomationTargetDraft,
  ) => void
  onRemove: () => void
}) {
  const fieldId = `automation-map-target-${index}`
  const availableTypeOptions = getAvailableAutomationTargetTypes(
    targets,
    index,
  )
  let destinationOptions: SelectOption[] = []
  switch (target.targetType) {
    case 'category':
      destinationOptions = options.categories
        .filter((category) => category.is_active || category.id === target.targetId)
        .map((category) => ({ value: category.id, label: category.name }))
      break
    case 'bank_account':
      destinationOptions = options.bankAccounts.map((account) => ({
        value: account.id,
        label: account.name,
      }))
      break
    case 'bank_card':
      destinationOptions = options.bankCards.map((card) => ({
        value: card.id,
        label: `${options.bankAccounts.find((account) => account.id === card.bank_account_id)?.name ?? 'Conta bancária'} · Final ${card.last_four_digits}${card.name ? ` · ${card.name}` : ''}`,
      }))
      break
    case 'card_account':
      destinationOptions = options.cardAccounts
      break
    case 'commitment':
      destinationOptions = options.commitments
      break
  }
  const usedIds = new Set(
    targets
      .filter(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.targetType === target.targetType &&
          other.targetId,
      )
      .map((other) => other.targetId),
  )
  destinationOptions = destinationOptions.filter(
    (option) => !usedIds.has(option.value) || option.value === target.targetId,
  )
  const selectedBankAccount = options.bankAccounts.find(
    (account) => account.id === target.targetId,
  )
  const selectedBankCard = options.bankCards.find(
    (card) => card.id === target.targetId,
  )
  const selectedCardAccount = options.bankAccounts.find(
    (account) => account.id === selectedBankCard?.bank_account_id,
  )

  return (
    <div className="space-y-4 rounded-md border border-border bg-muted/20 p-3">
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-4 sm:grid-cols-2">
          <FormField id={`${fieldId}-type`} label="Tipo de destino">
            <Select
              id={`${fieldId}-type`}
              value={target.targetType}
              options={availableTypeOptions}
              onValueChange={onTypeChange}
            />
          </FormField>
          {target.targetType === 'transaction_direction' ? (
            <FormField id={`${fieldId}-direction`} label="Tipo de fluxo">
              <Select
                id={`${fieldId}-direction`}
                value={target.targetValue}
                options={automationDirectionOptions}
                onValueChange={(targetValue) =>
                  onTargetChange((current) => ({ ...current, targetValue }))
                }
              />
            </FormField>
          ) : target.targetType === 'payment_method' ? (
            <FormField
              id={`${fieldId}-payment-method`}
              label="Forma de pagamento"
            >
              <Select
                id={`${fieldId}-payment-method`}
                value={target.targetValue}
                options={automationPaymentMethodOptions}
                onValueChange={(targetValue) =>
                  onTargetChange((current) => ({ ...current, targetValue }))
                }
              />
            </FormField>
          ) : target.targetType === 'description' ? (
            <FormField
              id={`${fieldId}-description`}
              label="Nome para o lançamento"
            >
              <Input
                id={`${fieldId}-description`}
                value={target.targetValue}
                maxLength={200}
                placeholder="Ex.: iFood"
                onChange={(event) => {
                  const targetValue = event.currentTarget.value
                  onTargetChange((current) => ({
                    ...current,
                    targetValue,
                  }))
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Aplica este nome nos processamentos com IA quando o texto de
                origem corresponder.
              </p>
            </FormField>
          ) : target.targetType === 'category' ? (
            <FormField id={`${fieldId}-destination`} label="Destino">
              <CategorySelect
                id={`${fieldId}-destination`}
                userId={userId}
                value={target.targetId}
                categories={options.categories}
                disabled={optionsLoading}
                onValueChange={(targetId) =>
                  onTargetChange((current) => ({ ...current, targetId }))
                }
              />
            </FormField>
          ) : (
            <FormField id={`${fieldId}-destination`} label="Destino">
              <Select
                id={`${fieldId}-destination`}
                value={target.targetId}
                disabled={optionsLoading}
                options={[
                  { value: '', label: 'Selecione um destino' },
                  ...destinationOptions,
                ]}
                renderOption={({ option, checked }) => {
                  if (target.targetType === 'bank_account') {
                    const account = options.bankAccounts.find(
                      (item) => item.id === option.value,
                    )
                    return account ? (
                      <BankAccountOption
                        account={account}
                        userId={userId}
                        checked={checked}
                      />
                    ) : (
                      option.label
                    )
                  }
                  if (target.targetType === 'bank_card') {
                    const card = options.bankCards.find(
                      (item) => item.id === option.value,
                    )
                    if (!card) return option.label
                    const account = options.bankAccounts.find(
                      (item) => item.id === card.bank_account_id,
                    )
                    return (
                      <BankCardOption
                        card={card}
                        account={account}
                        userId={userId}
                        checked={checked}
                      />
                    )
                  }
                  return option.label
                }}
                leftSection={
                  target.targetType === 'bank_account' &&
                  selectedBankAccount ? (
                    <BankAccountOptionLogo
                      account={selectedBankAccount}
                      userId={userId}
                    />
                  ) : target.targetType === 'bank_card' &&
                    selectedCardAccount ? (
                    <BankAccountOptionLogo
                      account={selectedCardAccount}
                      userId={userId}
                    />
                  ) : undefined
                }
                onValueChange={(targetId) =>
                  onTargetChange((current) => ({ ...current, targetId }))
                }
              />
            </FormField>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mt-6 shrink-0"
          aria-label="Remover destino"
          onClick={onRemove}
        >
          <Trash2 size={16} aria-hidden="true" />
        </Button>
      </div>

      {target.targetType === 'commitment' && (
        <FormField
          id={`${fieldId}-settlement-threshold`}
          label="Limiar para baixa automática de compromisso (%)"
        >
          <Input
            id={`${fieldId}-settlement-threshold`}
            type="number"
            min={1}
            max={100}
            step={1}
            value={target.settlementConfidenceThreshold}
            placeholder="Em branco para não habilitar"
            onChange={(event) =>
              onTargetChange((current) => ({
                ...current,
                settlementConfidenceThreshold: event.currentTarget.value,
              }))
            }
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Esse limiar será apenas armazenado nesta etapa; a baixa automática
            ainda não está ativa.
          </p>
        </FormField>
      )}
    </div>
  )
}

function isAutomationSource(value: string): value is AutomationSource {
  return value === 'email' || value === 'sms' || value === 'push' || value === 'wallet'
}

function isAutomationMatchMode(
  value: string,
): value is AutomationRuleDraft['matchMode'] {
  return value === 'contains' || value === 'exact' || value === 'starts_with'
}

function isAutomationTargetType(value: string): value is AutomationTargetType {
  return automationTargetTypeOptions.some((option) => option.value === value)
}
