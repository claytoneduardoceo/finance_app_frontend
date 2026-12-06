import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import {
  automationDirectionOptions,
  automationMatchModeOptions,
  automationPaymentMethodOptions,
  automationTargetTypeOptions,
} from '@/features/automation/automation-exception-mapping-model'
import { AutomationExceptionMappingForm } from '@/features/automation/components/automation-exception-mapping-form'
import {
  deleteAutomationExceptionRule,
  getAutomationCommitments,
  getAutomationExceptionRules,
  type AutomationExceptionRuleTarget,
  type AutomationExceptionRuleWithTargets,
} from '@/features/automation/automation-service'
import {
  formatAutomationDateTime,
  getAutomationErrorMessage,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'
import { useAccounts } from '@/features/accounts/hooks/use-accounts'
import { useCategories } from '@/features/categories/hooks/use-categories'

type AutomationExceptionMappingsProps = {
  userId: string
}

export function AutomationExceptionMappings({
  userId,
}: AutomationExceptionMappingsProps) {
  const queryClient = useQueryClient()
  const [editing, setEditing] =
    useState<AutomationExceptionRuleWithTargets | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [deleting, setDeleting] =
    useState<AutomationExceptionRuleWithTargets | null>(null)
  const accounts = useAccounts(userId)
  const categories = useCategories(userId)
  const commitmentsQuery = useQuery({
    queryKey: ['automation-commitments', userId],
    queryFn: () => getAutomationCommitments(userId),
  })
  const queryKey = ['automation-exception-rules', userId]
  const query = useQuery({
    queryKey,
    queryFn: () => getAutomationExceptionRules(userId),
  })
  const deleteMutation = useMutation({
    mutationFn: (ruleId: string) =>
      deleteAutomationExceptionRule(userId, ruleId),
    onSuccess: async () => {
      setDeleting(null)
      await queryClient.invalidateQueries({ queryKey })
    },
  })

  const accountData = accounts.data
  const categoryItems = categories.data?.categories ?? []
  const categoryOptions = categoryItems
    .filter((category) => category.is_active)
    .map((category) => ({ value: category.id, label: category.name }))
  const bankAccounts = accountData?.bankAccounts ?? []
  const bankCards = accountData?.bankCards ?? []
  const bankAccountOptions = bankAccounts.map((account) => ({
    value: account.id,
    label: account.name,
  }))
  const bankCardOptions = bankCards.map((card) => {
    const accountName = accountData?.bankAccounts.find(
      (account) => account.id === card.bank_account_id,
    )?.name
    return {
      value: card.id,
      label: `${accountName ?? 'Conta bancária'} · Final ${card.last_four_digits}${card.name ? ` · ${card.name}` : ''}`,
    }
  })
  const cardAccountOptions = (accountData?.cardAccounts ?? []).map(
    (account) => ({
      value: account.id,
      label: `${account.institution_name} · ${account.name}`,
    }),
  )
  const commitmentOptions = (commitmentsQuery.data ?? []).map(
    (commitment) => ({
      value: commitment.id,
      label: commitment.name,
    }),
  )
  const targetOptions = {
    categories: categoryItems,
    bankAccounts,
    bankCards,
    cardAccounts: cardAccountOptions,
    commitments: commitmentOptions,
  }
  const summaryOptions = {
    categories: categoryOptions,
    bankAccounts: bankAccountOptions,
    bankCards: bankCardOptions,
    cardAccounts: cardAccountOptions,
    commitments: commitmentOptions,
  }
  const hasOptionsError =
    accounts.isError || categories.isError || commitmentsQuery.isError
  const optionsLoading =
    accounts.isPending || categories.isPending || commitmentsQuery.isPending

  if (query.isError) {
    return (
      <div className="space-y-3 rounded-md border border-border bg-card p-5">
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar as regras de mapeamento:{' '}
          {getAutomationErrorMessage(query.error, 'erro desconhecido')}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void query.refetch()}
        >
          Tentar novamente
        </Button>
      </div>
    )
  }

  return (
    <section aria-label="Mapeamentos de exceções" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Associe um texto de origem a vários destinos, com no máximo um
          destino de cada tipo. Regras globais também orientam a IA ao revisar
          faturas de crédito e extratos bancários.
        </p>
        <Button
          type="button"
          className="shrink-0"
          onClick={() => {
            setEditing(null)
            setIsCreating(true)
          }}
        >
          <Plus size={16} aria-hidden="true" />
          Nova regra
        </Button>
      </div>

      {hasOptionsError && (
        <div className="flex flex-col gap-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar todas as entidades de destino.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void accounts.refetch()
              void categories.refetch()
              void commitmentsQuery.refetch()
            }}
          >
            Recarregar destinos
          </Button>
        </div>
      )}

      {query.isPending ? (
        <p
          role="status"
          className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground"
        >
          Carregando regras de mapeamento...
        </p>
      ) : query.data.length === 0 ? (
        <div className="rounded-md border border-border bg-card p-8 text-center">
          <p className="font-medium">Nenhuma regra configurada</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Crie uma regra para identificar uma descrição conhecida e mapear
            mais de uma informação.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {query.data.map((rule) => (
            <article
              key={rule.id}
              className="flex flex-col gap-3 rounded-md border border-border bg-card p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <p className="break-words font-medium">{rule.match_value}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {rule.source
                    ? getAutomationSourceLabel(rule.source)
                    : 'Todas as origens'}{' '}
                  ·{' '}
                  {automationMatchModeOptions.find(
                    (item) => item.value === rule.match_mode,
                  )?.label ?? rule.match_mode}
                </p>
                {rule.targets.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {rule.targets.map((target) => (
                      <RuleTargetSummary
                        key={target.id}
                        target={target}
                        options={summaryOptions}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Nenhum destino configurado. O destino vinculado pode ter
                    sido removido.
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  Prioridade {rule.priority} · {rule.enabled ? 'Ativa' : 'Inativa'} ·
                  atualizado {formatAutomationDateTime(rule.updated_at)}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Editar regra ${rule.match_value}`}
                  onClick={() => {
                    setIsCreating(false)
                    setEditing(rule)
                  }}
                >
                  <Pencil size={16} aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Excluir regra ${rule.match_value}`}
                  onClick={() => {
                    deleteMutation.reset()
                    setDeleting(rule)
                  }}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {(isCreating || editing) && (
        <AutomationExceptionMappingForm
          key={editing?.id ?? 'new'}
          userId={userId}
          rule={editing}
          targetOptions={targetOptions}
          bankCards={accountData?.bankCards ?? []}
          optionsLoading={optionsLoading}
          open
          onClose={() => {
            setEditing(null)
            setIsCreating(false)
          }}
        />
      )}

      <Dialog
        open={Boolean(deleting)}
        size="compact"
        title="Excluir regra"
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Excluir a regra “{deleting?.match_value}” e todos os seus destinos?
            Esta ação não pode ser desfeita.
          </p>
          {deleteMutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getAutomationErrorMessage(
                deleteMutation.error,
                'Não foi possível excluir a regra.',
              )}
            </p>
          )}
          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending || !deleting}
              onClick={() => {
                if (deleting) deleteMutation.mutate(deleting.id)
              }}
            >
              {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  )
}

function RuleTargetSummary({
  target,
  options,
}: {
  target: AutomationExceptionRuleTarget
  options: {
    categories: Array<{ value: string; label: string }>
    bankAccounts: Array<{ value: string; label: string }>
    bankCards: Array<{ value: string; label: string }>
    cardAccounts: Array<{ value: string; label: string }>
    commitments: Array<{ value: string; label: string }>
  }
}) {
  const targetTypeLabel =
    automationTargetTypeOptions.find(
      (option) => option.value === target.target_type,
    )?.label ?? 'Destino'
  let destinationLabel = 'Indisponível'
  switch (target.target_type) {
    case 'category':
      destinationLabel = getOptionLabel(options.categories, target.category_id)
      break
    case 'bank_account':
      destinationLabel = getOptionLabel(
        options.bankAccounts,
        target.bank_account_id,
      )
      break
    case 'bank_card':
      destinationLabel = getOptionLabel(options.bankCards, target.bank_card_id)
      break
    case 'card_account':
      destinationLabel = getOptionLabel(
        options.cardAccounts,
        target.card_account_id,
      )
      break
    case 'commitment':
      destinationLabel = getOptionLabel(
        options.commitments,
        target.recurring_series_id,
      )
      break
    case 'transaction_direction':
      destinationLabel =
        automationDirectionOptions.find(
          (option) => option.value === target.transaction_direction,
        )?.label ?? destinationLabel
      break
    case 'payment_method':
      destinationLabel =
        automationPaymentMethodOptions.find(
          (option) => option.value === target.payment_method,
        )?.label ?? destinationLabel
      break
    case 'description':
      destinationLabel = target.description_value ?? 'Indisponível'
      break
  }

  return (
    <li className="text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{targetTypeLabel}:</span>{' '}
      {destinationLabel}
      {target.target_type === 'commitment' &&
        target.auto_settle_confidence_threshold !== null && (
          <span>
            {' · '}limiar {Math.round(
              target.auto_settle_confidence_threshold * 100,
            )}
            % (ainda não executado)
          </span>
        )}
    </li>
  )
}

function getOptionLabel(
  options: Array<{ value: string; label: string }>,
  value: string | null,
) {
  return options.find((option) => option.value === value)?.label ?? 'Indisponível'
}
