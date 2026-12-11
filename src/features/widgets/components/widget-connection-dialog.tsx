import { useState, type FormEvent } from 'react'
import { Check, Copy, KeyRound, Plus, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { formatAutomationDateTime, getAutomationErrorMessage } from '@/features/automation/automation-utils'
import { useWidgetTokens } from '@/features/widgets/hooks/use-widget-tokens'
import { getWidgetEndpointUrl } from '@/features/widgets/widget-service'

type WidgetConnectionDialogProps = {
  userId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function WidgetConnectionDialog({ userId, open, onOpenChange }: WidgetConnectionDialogProps) {
  const { tokens, create, revoke } = useWidgetTokens(userId, open)
  const [label, setLabel] = useState('')
  const [newToken, setNewToken] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const endpoint = getWidgetEndpointUrl()

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = label.trim()
    if (!value || create.isPending) return
    setError(null)
    try {
      setNewToken(await create.mutateAsync(value))
      setLabel('')
    } catch (cause) {
      setError(`Não foi possível criar o token: ${getAutomationErrorMessage(cause, 'erro desconhecido')}`)
    }
  }

  async function handleRevoke(id: string) {
    setError(null)
    try {
      await revoke.mutateAsync(id)
      setConfirmingId(null)
    } catch (cause) {
      setError(`Não foi possível revogar o token: ${getAutomationErrorMessage(cause, 'erro desconhecido')}`)
    }
  }

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
    } catch {
      setCopied(null)
    }
  }

  function close(next: boolean) {
    if (!next) {
      setNewToken(null)
      setCopied(null)
      setConfirmingId(null)
      setError(null)
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} title="Conectar widget" onOpenChange={close} size="standard">
      <div className="space-y-4">
        <div className="space-y-2 rounded-md border border-border bg-muted/30 p-4 text-sm">
          <p className="text-muted-foreground">
            O celular busca os dados com um <code>GET</code> neste endereço, enviando o token no cabeçalho{' '}
            <code>Authorization: Bearer fw_…</code>. O token só permite ler os dados do widget.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={endpoint} readOnly aria-label="Endereço do widget" className="font-mono text-xs" />
            <Button type="button" variant="outline" className="shrink-0" onClick={() => void copy(endpoint, 'endpoint')}>
              {copied === 'endpoint' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              Copiar
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Os valores são atualizados sempre que esta página é aberta e ajustados no endpoint com as compras lançadas depois.
          </p>
        </div>

        <form
          onSubmit={(event) => void handleCreate(event)}
          className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
        >
          <FormField id="widget-token-label" label="Nome do dispositivo">
            <Input
              id="widget-token-label"
              value={label}
              maxLength={80}
              placeholder="Ex.: iPhone"
              required
              onChange={(event) => setLabel(event.currentTarget.value)}
            />
          </FormField>
          <Button type="submit" disabled={create.isPending || !label.trim()}>
            <Plus size={16} aria-hidden="true" />
            {create.isPending ? 'Criando...' : 'Criar token'}
          </Button>
        </form>

        {error && (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {newToken && (
          <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-4">
            <p className="flex items-center gap-2 text-sm font-medium">
              <KeyRound size={16} aria-hidden="true" className="text-primary" />
              Copie e guarde este token agora
            </p>
            <p className="text-xs text-muted-foreground">Ele não poderá ser consultado novamente.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={newToken} readOnly aria-label="Token do widget" className="font-mono text-xs" />
              <Button type="button" variant="outline" className="shrink-0" onClick={() => void copy(newToken, 'token')}>
                {copied === 'token' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                Copiar token
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <h3 className="text-sm font-medium">Tokens ativos</h3>
          {tokens.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">Carregando tokens...</p>
          ) : tokens.isError ? (
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar os tokens.</p>
          ) : tokens.data.length === 0 ? (
            <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">Nenhum token ativo.</p>
          ) : (
            tokens.data.map((token) => (
              <article key={token.id} className="space-y-3 rounded-md border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2">
                    <Smartphone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{token.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {token.last_used_at
                          ? `Último uso em ${formatAutomationDateTime(token.last_used_at)}`
                          : `Criado em ${formatAutomationDateTime(token.created_at)}`}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmingId(confirmingId === token.id ? null : token.id)}
                  >
                    Revogar
                  </Button>
                </div>
                {confirmingId === token.id && (
                  <div className="flex flex-col gap-2 rounded-sm border border-destructive/20 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-muted-foreground">O widget deixará de receber dados com este token.</p>
                    <div className="flex shrink-0 gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={revoke.isPending}
                        onClick={() => void handleRevoke(token.id)}
                      >
                        {revoke.isPending ? 'Revogando...' : 'Confirmar'}
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </Dialog>
  )
}
