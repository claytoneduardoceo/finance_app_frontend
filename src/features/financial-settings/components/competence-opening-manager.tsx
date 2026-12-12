import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { formatCurrency } from '@/features/accounts/account-utils'
import { getTodayLocalDate } from '@/features/invoices/invoice-types'
import { createSupabaseClient } from '@/lib/supabase/client'
import type { Json } from '@/lib/supabase/database.types'

function isObject(value: Json | undefined): value is { [key: string]: Json | undefined } {
  return value !== undefined && value !== null && typeof value === 'object' && !Array.isArray(value)
}

async function getOpening(userId: string) {
  const { data, error } = await createSupabaseClient().from('profiles')
    .select('financial_tracking_start_month,preferences').eq('id', userId).single()
  if (error) throw error
  if (!isObject(data.preferences)) throw new Error('Preferências inválidas.')
  const competence = data.preferences.competence
  if (competence !== undefined && !isObject(competence)) throw new Error('Preferências de competência inválidas.')
  const opening = competence?.openingBalance
  if (opening !== undefined && (typeof opening !== 'number' || !Number.isFinite(opening))) {
    throw new Error('A abertura de competência salva é inválida.')
  }
  return { month: data.financial_tracking_start_month, opening: opening ?? null }
}

export function CompetenceOpeningManager({ userId }: { userId: string }) {
  const [editing, setEditing] = useState(false)
  const query = useQuery({ queryKey: ['competence-opening', userId], queryFn: () => getOpening(userId) })
  if (query.isPending) return <p role="status" className="text-sm text-muted-foreground">Carregando abertura...</p>
  if (query.isError || !query.data) return <div className="space-y-3">
    <p role="alert" className="text-sm text-destructive">Não foi possível carregar a abertura da competência.</p>
    <Button type="button" variant="outline" onClick={() => void query.refetch()}>Tentar novamente</Button>
  </div>
  const settings = query.data
  return <div className="space-y-4 overflow-y-auto">
    <div>
      <h2 className="text-base font-semibold">Competência inicial</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        A abertura é aplicada somente no primeiro mês. Inclua nela o saldo inicial das contas e os ajustes
        necessários para receitas e despesas anteriores ao início do controle.
      </p>
    </div>
    <div className="rounded-lg border border-border p-3 text-sm">
      <p>Mês inicial: <strong>{settings.month ? `${settings.month.slice(5, 7)}/${settings.month.slice(0, 4)}` : 'Não definido'}</strong></p>
      <p>Abertura: <strong>{settings.opening === null ? 'Não configurada' : formatCurrency(settings.opening)}</strong></p>
    </div>
    <Button type="button" variant="outline" onClick={() => setEditing(true)}>Configurar abertura</Button>
    {editing && <OpeningDialog userId={userId} initialMonth={settings.month} initialOpening={settings.opening} onClose={() => setEditing(false)} />}
  </div>
}

function OpeningDialog({ userId, initialMonth, initialOpening, onClose }: {
  userId: string
  initialMonth: string | null
  initialOpening: number | null
  onClose: () => void
}) {
  const client = useQueryClient()
  const [month, setMonth] = useState(initialMonth?.slice(0, 7) ?? getTodayLocalDate().slice(0, 7))
  const [amount, setAmount] = useState(initialOpening === null ? '' : String(initialOpening))
  const [confirmClose, setConfirmClose] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = month !== (initialMonth?.slice(0, 7) ?? getTodayLocalDate().slice(0, 7)) ||
    amount !== (initialOpening === null ? '' : String(initialOpening))

  function requestClose() {
    if (saving) return
    if (dirty) setConfirmClose(true)
    else onClose()
  }

  async function save() {
    const value = Number(amount)
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > getTodayLocalDate().slice(0, 7) ||
      amount.trim() === '' || amount === '-' || !Number.isFinite(value) ||
      Math.abs(value) > 9999999999999.99 || !/^-?\d+(\.\d{0,2})?$/.test(amount)) {
      setError('Informe um mês inicial válido e um valor com até duas casas decimais.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const { error: saveError } = await createSupabaseClient().rpc('save_competence_opening', {
        p_month_start: `${month}-01`, p_opening_balance: value,
      })
      if (saveError) throw saveError
      await Promise.all([
        client.invalidateQueries({ queryKey: ['competence-opening', userId] }),
        client.invalidateQueries({ queryKey: ['monthly-financial-timeline', userId] }),
        client.invalidateQueries({ queryKey: ['monthly-cash-flow', userId] }),
        client.invalidateQueries({ queryKey: ['competence-monthly-summary', userId] }),
        client.invalidateQueries({ queryKey: ['monthly-competence-balance-breakdown', userId] }),
      ])
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message :
        failure && typeof failure === 'object' && 'message' in failure && typeof failure.message === 'string'
          ? failure.message : 'Não foi possível salvar a abertura.')
    } finally {
      setSaving(false)
    }
  }

  return <>
    <Dialog open title="Abertura da competência" size="fit" onOpenChange={(open) => { if (!open) requestClose() }}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Informe a posição conciliada do primeiro mês. Ela pode ser positiva ou negativa e não altera as contas nem os lançamentos.
          Revise valores recebidos ou baixados antes do início para evitar contagens duplicadas.
        </p>
        <FormField id="competence-start-month" label="Mês inicial">
          <Input id="competence-start-month" type="month" leftSection={null} value={month}
            max={getTodayLocalDate().slice(0, 7)} disabled={initialMonth !== null || saving}
            onChange={(event) => setMonth(event.currentTarget.value)} />
        </FormField>
        <FormField id="competence-opening" label="Posição inicial">
          <CurrencyInput id="competence-opening" value={amount} onValueChange={setAmount} disabled={saving} />
        </FormField>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={requestClose}>Cancelar</Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>{saving ? 'Salvando...' : 'Salvar'}</Button>
        </div>
      </div>
    </Dialog>
    <Dialog open={confirmClose} title="Descartar alterações?" size="compact" onOpenChange={(open) => setConfirmClose(open)}>
      <div className="space-y-4">
        <p className="text-sm">As alterações na abertura ainda não foram salvas.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setConfirmClose(false)}>Continuar editando</Button>
          <Button type="button" variant="destructive" onClick={onClose}>Descartar alterações</Button>
        </div>
      </div>
    </Dialog>
  </>
}
