import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  getAutomationCandidateOriginalRequest,
  type AutomationSource,
} from '@/features/automation/automation-service'
import {
  getAutomationErrorMessage,
  getAutomationSourceLabel,
} from '@/features/automation/automation-utils'

type Props = {
  userId: string
  eventId: string | null
  source: AutomationSource | null
}

function getRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function getOriginalNotificationText(rawRequest: string): string {
  let parsedRequest: unknown
  try {
    parsedRequest = JSON.parse(rawRequest)
  } catch (error) {
    if (error instanceof SyntaxError) return rawRequest
    throw error
  }

  const request = getRecord(parsedRequest)
  if (!request || !('payload' in request)) return rawRequest

  const payload = request.payload
  if (typeof payload === 'string') return payload
  if (typeof payload === 'object' && payload !== null) {
    return JSON.stringify(payload, null, 2)
  }
  return rawRequest
}

export function AutomationOriginalNotification({
  userId,
  eventId,
  source,
}: Props) {
  const query = useQuery({
    queryKey: ['automation-candidate-original-request', userId, eventId],
    queryFn: () => {
      if (!eventId) throw new Error('Evento da notificação não encontrado.')
      return getAutomationCandidateOriginalRequest(userId, eventId)
    },
    enabled: Boolean(eventId),
  })

  const rawRequest = query.data?.raw_request

  return (
    <section
      aria-label="Notificação original recebida"
      className="space-y-2 rounded-md border border-primary/20 bg-primary/[0.04] p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-foreground">
          Notificação original recebida
        </p>
        {source && (
          <span className="text-xs text-muted-foreground">
            {getAutomationSourceLabel(source)}
          </span>
        )}
      </div>

      {!eventId ? (
        <p className="text-sm text-muted-foreground">
          O conteúdo original não está mais disponível ou expirou.
        </p>
      ) : query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando conteúdo original...
        </p>
      ) : query.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o conteúdo original:{' '}
            {getAutomationErrorMessage(query.error, 'erro desconhecido')}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Tentar novamente
          </Button>
        </div>
      ) : rawRequest ? (
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm text-muted-foreground">
          {getOriginalNotificationText(rawRequest)}
        </pre>
      ) : (
        <p className="text-sm text-muted-foreground">
          O conteúdo original não está mais disponível ou expirou.
        </p>
      )}
    </section>
  )
}
