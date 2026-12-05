import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, KeyRound, Plus, Smartphone, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  createAutomationIngestionToken,
  getAutomationIngestionTokens,
  revokeAutomationIngestionToken,
  type AutomationIngestionToken,
} from '@/features/automation/automation-service'
import {
  formatAutomationDateTime,
  getAutomationErrorMessage,
} from '@/features/automation/automation-utils'

type AutomationDeviceSettingsProps = {
  userId: string
}

const queryKeyForDevices = (userId: string) => [
  'automation-ingestion-devices',
  userId,
]

export function AutomationDeviceSettings({
  userId,
}: AutomationDeviceSettingsProps) {
  const queryClient = useQueryClient()
  const [deviceLabel, setDeviceLabel] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [confirmingRevokeId, setConfirmingRevokeId] = useState<string | null>(
    null,
  )
  const [newToken, setNewToken] = useState<string | null>(null)
  const [copyMessage, setCopyMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const queryKey = queryKeyForDevices(userId)
  const query = useQuery({
    queryKey,
    queryFn: getAutomationIngestionTokens,
  })
  const devices = query.data ?? []
  const activeDevices = devices.filter((device) => !device.revoked_at)
  const revokedDevices = devices.filter((device) => device.revoked_at)

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const label = deviceLabel.trim()
    if (!label || isCreating) return

    setIsCreating(true)
    setActionError(null)
    setActionNotice(null)
    setCopyMessage(null)
    setNewToken(null)

    try {
      const created = await createAutomationIngestionToken(label)
      setNewToken(created.token)
      setDeviceLabel('')
      setActionNotice(`Token criado para “${created.device.label}”.`)
      await queryClient.invalidateQueries({ queryKey })
    } catch (error) {
      setActionError(
        `Não foi possível criar o token: ${getAutomationErrorMessage(error, 'erro desconhecido')}`,
      )
      void queryClient.invalidateQueries({ queryKey })
    } finally {
      setIsCreating(false)
    }
  }

  async function handleRevoke(device: AutomationIngestionToken) {
    if (revokingId) return

    setRevokingId(device.id)
    setActionError(null)
    setActionNotice(null)

    try {
      await revokeAutomationIngestionToken(device.id)
      setConfirmingRevokeId(null)
      setActionNotice(`O dispositivo “${device.label}” foi revogado.`)
      await queryClient.invalidateQueries({ queryKey })
    } catch (error) {
      setActionError(
        `Não foi possível revogar o dispositivo: ${getAutomationErrorMessage(error, 'erro desconhecido')}`,
      )
      void queryClient.invalidateQueries({ queryKey })
    } finally {
      setRevokingId(null)
    }
  }

  async function handleCopyToken() {
    if (!newToken) return

    setActionError(null)
    try {
      await navigator.clipboard.writeText(newToken)
      setCopyMessage('Token copiado. Guarde-o no Atalho do iPhone.')
    } catch {
      setCopyMessage(
        'Não foi possível copiar automaticamente. Selecione e copie o token exibido.',
      )
    }
  }

  function renderDevice(device: AutomationIngestionToken) {
    const revoked = device.revoked_at !== null

    return (
      <article
        key={device.id}
        className="space-y-3 rounded-md border border-border bg-card p-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 rounded-sm bg-muted p-2 text-muted-foreground">
              <Smartphone size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h4 className="break-words font-medium">{device.label}</h4>
              <p className="mt-1 text-xs text-muted-foreground">
                Criado em {formatAutomationDateTime(device.created_at)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {device.last_used_at
                  ? `Último uso em ${formatAutomationDateTime(device.last_used_at)}`
                  : 'Ainda não utilizado'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <span
              className={`rounded-sm px-2 py-1 text-xs ${
                revoked
                  ? 'bg-muted text-muted-foreground'
                  : 'bg-income/10 text-income'
              }`}
            >
              {revoked ? 'Revogado' : 'Ativo'}
            </span>
            {!revoked && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={revokingId !== null}
                onClick={() => {
                  setActionError(null)
                  setActionNotice(null)
                  setConfirmingRevokeId(
                    confirmingRevokeId === device.id ? null : device.id,
                  )
                }}
              >
                Revogar
              </Button>
            )}
          </div>
        </div>

        {confirmingRevokeId === device.id && !revoked && (
          <div className="flex flex-col gap-3 rounded-sm border border-destructive/20 bg-destructive/5 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              O Atalho deixará de conseguir enviar mensagens usando este token.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={revokingId === device.id}
                onClick={() => setConfirmingRevokeId(null)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={revokingId === device.id}
                onClick={() => void handleRevoke(device)}
              >
                {revokingId === device.id ? 'Revogando...' : 'Confirmar revogação'}
              </Button>
            </div>
          </div>
        )}

        {revoked && device.revoked_at && (
          <p className="text-xs text-muted-foreground">
            Revogado em {formatAutomationDateTime(device.revoked_at)}
          </p>
        )}
      </article>
    )
  }

  return (
    <section aria-label="Dispositivos de ingestão" className="space-y-4">
      <div className="space-y-2 rounded-md border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <KeyRound
            size={18}
            className="mt-0.5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-medium">Dispositivos conectados</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Crie um token exclusivo para cada Atalho ou dispositivo que enviará
              notificações. Use um nome reconhecível, como “Atalho do iPhone”.
              O token não expira automaticamente e pode ser revogado a qualquer
              momento nesta seção.
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={(event) => void handleCreate(event)}
        className="grid gap-3 rounded-md border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
      >
        <FormField id="automation-device-label" label="Nome do dispositivo">
          <Input
            id="automation-device-label"
            value={deviceLabel}
            maxLength={80}
            placeholder="Ex.: Atalho do iPhone"
            required
            onChange={(event) => setDeviceLabel(event.currentTarget.value)}
          />
        </FormField>
        <Button type="submit" disabled={isCreating || !deviceLabel.trim()}>
          <Plus size={16} aria-hidden="true" />
          {isCreating ? 'Criando...' : 'Criar token'}
        </Button>
      </form>

      {actionError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {actionError}
        </p>
      )}
      {actionNotice && (
        <p role="status" className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          {actionNotice}
        </p>
      )}

      {newToken && (
        <div className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <KeyRound
                size={17}
                className="mt-0.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div>
                <h3 className="font-medium">Copie e guarde este token agora</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Por segurança, ele não poderá ser consultado novamente. Se
                  perder este valor, revogue o dispositivo e crie outro token.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Ocultar token"
              title="Ocultar token"
              onClick={() => {
                setNewToken(null)
                setCopyMessage(null)
              }}
            >
              <X size={17} aria-hidden="true" />
            </Button>
          </div>
          <FormField id="automation-device-token" label="Token do dispositivo">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="automation-device-token"
                value={newToken}
                readOnly
                className="font-mono text-xs"
                aria-label="Token do dispositivo, exibido uma única vez"
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0"
                onClick={() => void handleCopyToken()}
              >
                <Copy size={16} aria-hidden="true" />
                Copiar token
              </Button>
            </div>
          </FormField>
          {copyMessage && (
            <p
              role="status"
              className="flex items-start gap-2 text-sm text-muted-foreground"
            >
              {copyMessage.startsWith('Token copiado.') && (
                <Check
                  size={16}
                  className="mt-0.5 shrink-0 text-income"
                  aria-hidden="true"
                />
              )}
              {copyMessage}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            No Atalho, use o valor como <code>Bearer</code> no cabeçalho{' '}
            <code>Authorization</code>. Nunca use a chave service_role.
          </p>
        </div>
      )}

      {query.isError ? (
        <div className="space-y-3 rounded-md border border-border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os dispositivos:{' '}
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
      ) : query.isPending ? (
        <p
          role="status"
          className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground"
        >
          Carregando dispositivos...
        </p>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-sm font-medium">
              Ativos <span className="text-muted-foreground">({activeDevices.length})</span>
            </h3>
            {activeDevices.length > 0 ? (
              activeDevices.map(renderDevice)
            ) : (
              <div className="rounded-md border border-border bg-card p-5 text-sm text-muted-foreground">
                Nenhum dispositivo ativo. Crie um token para configurar seu
                primeiro Atalho.
              </div>
            )}
          </div>

          {revokedDevices.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">
                Revogados ({revokedDevices.length})
              </h3>
              {revokedDevices.map(renderDevice)}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
