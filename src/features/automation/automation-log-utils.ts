import { getAutomationSourceLabel } from './automation-utils'

export function getAutomationLogTitle(rawRequest: string | null, source: string): string {
  if (!rawRequest) return `${getAutomationSourceLabel(source)} · conteúdo expirado`
  let payload: unknown = rawRequest
  try {
    const original: unknown = JSON.parse(rawRequest)
    if (typeof original === 'object' && original !== null && 'payload' in original) {
      payload = original.payload
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  if (typeof payload === 'object' && payload !== null) {
    for (const field of ['descricao', 'description', 'title', 'titulo', 'text', 'body']) {
      if (field in payload) {
        const value: unknown = Reflect.get(payload, field)
        if (typeof value === 'string' && value.trim()) {
          payload = value
          break
        }
      }
    }
  }
  if (typeof payload !== 'string') return getAutomationSourceLabel(source)
  const lines = payload.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const purchase = lines.find((line) => /^Compra (?:de )?R\$\s*[\d.,]+\s+em\s+/i.test(line))
  const title = (purchase ?? lines[0] ?? getAutomationSourceLabel(source))
    .replace(/\s+realizada\b[\s\S]*$/i, '')
    .replace(/,\s*data:\s*[\s\S]*$/i, '')
    .replace(/\s+/g, ' ').trim()
  return title.length > 120 ? `${title.slice(0, 117)}...` : title
}

export function getAutomationLogDate(value: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function formatAutomationLogDateTime(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short',
  }).format(new Date(value))
}

export const automationLogStatusLabels: Record<string, string> = {
  inserted: 'Inserido', needs_context: 'Precisou de contexto', failed: 'Falhou',
  ignored: 'Ignorado', received: 'Recebido', processing: 'Processando', processed: 'Processado',
}

export function getAutomationLogStatusTone(status: string) {
  switch (status) {
    case 'inserted': return 'bg-income/10 text-income'
    case 'needs_context': return 'bg-warning/15 text-warning'
    case 'failed': return 'bg-destructive/10 text-destructive'
    case 'processing': return 'bg-primary/10 text-primary'
    default: return 'bg-muted text-muted-foreground'
  }
}
