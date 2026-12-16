import { useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { reprocessAutomationLog, type AutomationLog } from '../automation-service'
import { automationLogStatusLabels, formatAutomationLogDateTime, getAutomationLogStatusTone, getAutomationLogTitle } from '../automation-log-utils'
import {
  getAutomationErrorMessage, getAutomationOriginLabel,
  getAutomationOutcomeLabel, getAutomationProcessingErrorLabel, getAutomationSourceLabel,
  getAutomationStoredErrorDetail, getAutomationResolutionSummary,
} from '../automation-utils'

export function AutomationLogRow({ item, userId }: { item: AutomationLog; userId: string }) {
  const [expanded, setExpanded] = useState(false)
  const [openedAt] = useState(() => Date.now())
  const panelId = useId()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => reprocessAutomationLog(item.id),
    onSuccess: async () => {
      await Promise.all([
        'automation-logs', 'automation-candidates', 'automation-review-count',
        'automation-notification-archive', 'automation-recent-notifications',
        'transactions', 'credit-card-invoices', 'monthly-commitments', 'commitment-status-notifications',
        'accounts', 'benefit-monthly-summary', 'bank-statement', 'dashboard-overview',
        'monthly-financial-timeline', 'monthly-cash-flow',
      ].map((key) => queryClient.invalidateQueries({ queryKey: [key, userId] })))
    },
  })
  const status = item.processing_status
  const title = getAutomationLogTitle(item.raw_request, item.source)
  const canReprocess = item.raw_request !== null &&
    Date.parse(item.raw_request_expires_at) > openedAt &&
    item.outcome !== 'idempotency_conflict' && status !== 'processing'
  const attempts = Array.isArray(item.reprocessing_history) ? item.reprocessing_history : []
  const notes = getAutomationStoredErrorDetail(item.processing_result)
  const resolution = getAutomationResolutionSummary(item.candidate_extracted_data)
  return (
    <li className="relative min-w-0 py-1 pl-[4.75rem] pr-4 before:absolute before:left-[4.75rem] before:right-7 before:top-0 before:h-px before:bg-border/30 sm:py-1.5 sm:pl-20 sm:pr-5 sm:before:left-20">
      <Button
        type="button" variant="ghost"
        aria-expanded={expanded} aria-controls={panelId}
        classNames={{ label: 'w-full whitespace-normal' }}
        className="h-auto min-h-12 w-full min-w-0 justify-start rounded-lg px-1 py-0.5 text-left text-foreground hover:bg-primary/[0.025]"
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 flex-1 basis-48">
            <span className="block break-words text-sm font-medium">{title}</span>
            <time dateTime={item.received_at} className="mt-1 block text-xs font-normal text-muted-foreground">
              {formatAutomationLogDateTime(item.received_at)}
            </time>
          </span>
          <span className={`shrink-0 rounded-md px-2 py-1 text-xs font-medium ${getAutomationLogStatusTone(status)}`}>
            {automationLogStatusLabels[status] ?? status}
          </span>
        </span>
      </Button>
      {expanded && (
        <div id={panelId} className="mt-2 space-y-3 rounded-lg bg-background/40 p-3">
          <p className="text-xs text-muted-foreground">
            {getAutomationSourceLabel(item.source)} · {getAutomationOriginLabel(item.request_origin)} · {getAutomationOutcomeLabel(item.outcome)}
          </p>
          {(item.error_code || notes || item.missing_fields.length > 0 || resolution.length > 0) && (
            <div className="rounded-md border border-border bg-card p-3 text-sm">
              <h3 className="mb-2 font-medium">Notas do processamento</h3>
              {item.error_code && <p className="font-medium">{getAutomationProcessingErrorLabel(item.error_code)}</p>}
              {notes && <p className="mt-1 break-words text-muted-foreground">{notes}</p>}
              {item.missing_fields.length > 0 && <p className="mt-1 text-muted-foreground">Contexto necessário: {item.missing_fields.join(', ')}.</p>}
              {resolution.map((note) => <p key={note} className="mt-1 break-words text-muted-foreground">{note}</p>)}
            </div>
          )}
          <h3 className="text-sm font-medium">Requisição original</h3>
          {item.raw_request ? (
            <>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md bg-card p-3 text-xs">{item.raw_request}</pre>
              <p className="text-xs text-muted-foreground">Conteúdo retido até {formatAutomationLogDateTime(item.raw_request_expires_at)}.</p>
            </>
          ) : <p className="text-sm text-muted-foreground">O conteúdo original expirou; os metadados foram preservados.</p>}
          <p className="break-all text-xs text-muted-foreground">Hash SHA-256 do payload: {item.payload_hash}</p>
          <p className="text-xs text-muted-foreground">Identificador técnico do conteúdo; não é uma chave de acesso.</p>
          {attempts.length > 0 && (
            <div className="space-y-1 text-xs text-muted-foreground">
              <h3 className="font-medium text-foreground">Reprocessamentos: {attempts.length}</h3>
              {attempts.map((attempt, index) => {
                if (typeof attempt !== 'object' || attempt === null || Array.isArray(attempt)) return null
                const date = attempt.requested_at
                const previous = attempt.previous_status
                return <p key={index}>
                  {typeof date === 'string' ? formatAutomationLogDateTime(date) : ''}
                  {typeof previous === 'string' ? ` · anterior: ${automationLogStatusLabels[previous] ?? previous}` : ''}
                </p>
              })}
            </div>
          )}
          <Button type="button" variant="outline" disabled={!canReprocess || mutation.isPending} onClick={() => mutation.mutate()}>
            <RotateCcw size={16} aria-hidden="true" />
            {mutation.isPending ? 'Reprocessando...' : 'Reprocessar'}
          </Button>
          <p className="text-xs text-muted-foreground">
            Usa o mesmo evento e log, sem desfazer movimentações existentes. Uma entrada já registrada pode ser identificada como duplicada.
          </p>
          {mutation.isError && <p role="alert" className="text-sm text-destructive">{getAutomationErrorMessage(mutation.error, 'Não foi possível reprocessar o log.')}</p>}
          {mutation.isSuccess && <p role={mutation.data.status === 'failed' ? 'alert' : 'status'} className={`text-sm ${mutation.data.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>
            Resultado: {automationLogStatusLabels[mutation.data.status] ?? mutation.data.status}.
            {mutation.data.errorCode && ` ${getAutomationProcessingErrorLabel(mutation.data.errorCode)}.`}
            {mutation.data.reason && ` ${getAutomationProcessingErrorLabel(mutation.data.reason)}.`}
          </p>}
        </div>
      )}
    </li>
  )
}
