import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  simulateAutomationEntry,
  type AutomationSimulationSource,
} from '@/features/automation/automation-service'
import {
  getAutomationErrorMessage,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'

const sourceOptions = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'push', label: 'Notificação push' },
]

const processingErrorLabels: Record<string, string> = {
  ai_not_configured: 'A integração de IA não está configurada.',
  ai_access_denied: 'Este usuário não tem acesso ao processamento de IA.',
  ai_request_failed: 'A IA não conseguiu processar a entrada.',
  invalid_parser_response: 'A IA retornou dados em formato inválido.',
  processing_failed: 'O processamento falhou. Consulte os logs para detalhes.',
}

type AutomationSimulatorProps = {
  userId: string
}

export function AutomationSimulator({ userId }: AutomationSimulatorProps) {
  const queryClient = useQueryClient()
  const [source, setSource] = useState<AutomationSimulationSource>('push')
  const [payload, setPayload] = useState('')
  const mutation = useMutation({
    mutationFn: () => simulateAutomationEntry(source, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['automation-logs', userId] }),
        queryClient.invalidateQueries({ queryKey: ['automation-candidates', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['automation-notification-archive', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['automation-recent-notifications', userId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['automation-review-count', userId],
        }),
        queryClient.invalidateQueries({ queryKey: ['transactions', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'benefit-balances'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['accounts', userId, 'bank-balances'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['benefit-monthly-summary', userId],
        }),
      ])
    },
  })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <section aria-label="Simulador de entrada" className="space-y-4">
      <div className="rounded-md border border-border bg-card p-4 sm:p-5">
        <h2 className="font-semibold">Simulador de entradas</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          As simulações são registradas nos logs e usam as mesmas validações das
          notificações reais. Entradas completas podem criar movimentações e pagamentos.
        </p>
      </div>

      <form
        className="space-y-4 rounded-md border border-border bg-card p-4 sm:p-5"
        onSubmit={handleSubmit}
      >
        <FormField id="automation-simulator-source" label="Origem da entrada">
          <Select
            id="automation-simulator-source"
            value={source}
            options={sourceOptions}
            disabled={mutation.isPending}
            onValueChange={(value) => {
              if (value === 'email' || value === 'sms' || value === 'push') {
                setSource(value)
              }
            }}
          />
        </FormField>

        <FormField id="automation-simulator-payload" label="Texto capturado">
          <Textarea
            id="automation-simulator-payload"
            value={payload}
            maxLength={8000}
            required
            rows={8}
            placeholder="Cole aqui o conteúdo de um email, SMS ou notificação."
            disabled={mutation.isPending}
            onChange={(event) => {
              setPayload(event.currentTarget.value)
              mutation.reset()
            }}
          />
          <p className="text-xs text-muted-foreground">
            {payload.length}/8.000 caracteres · origem: {getAutomationSourceLabel(source)}
          </p>
        </FormField>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            disabled={mutation.isPending || !payload.trim()}
          >
            {mutation.isPending ? 'Processando...' : 'Processar'}
          </Button>
          {mutation.isSuccess && mutation.data.status !== 'failed' && (
            <p role="status" className="text-sm text-income">
              {mutation.data.status === 'inserted'
                ? 'Entrada processada com sucesso.'
                : mutation.data.status === 'ignored'
                  ? mutation.data.reason === 'reversal_matched'
                    ? 'A compra original correspondente foi cancelada.'
                    : mutation.data.reason === 'non_financial_ignored'
                      ? 'Mensagem sem movimentação financeira ignorada.'
                      : mutation.data.reason === 'duplicate_ignored'
                        ? 'Entrada duplicada ignorada automaticamente.'
                        : 'Entrada ignorada. Consulte os logs para detalhes.'
                  : 'Entrada registrada para revisão de contexto.'}
            </p>
          )}
          {mutation.isSuccess && mutation.data.status === 'failed' && (
            <p role="alert" className="text-sm text-destructive">
              {processingErrorLabels[mutation.data.errorCode ?? ''] ??
                'O processamento falhou. Consulte os logs.'}
            </p>
          )}
          {mutation.isError && (
            <p role="alert" className="text-sm text-destructive">
              {getAutomationErrorMessage(
                mutation.error,
                'Não foi possível processar a entrada.',
              )}
            </p>
          )}
        </div>

        {mutation.isSuccess && (
          <p className="break-all text-xs text-muted-foreground">
            Evento registrado: {mutation.data.eventId}
          </p>
        )}
      </form>
    </section>
  )
}
