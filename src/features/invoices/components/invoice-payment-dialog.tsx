import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog } from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import {
  BankAccountOption,
  BankAccountOptionLogo,
} from '@/features/accounts/components/bank-account-option'
import { getAccounts } from '@/features/accounts/accounts-service'
import { formatCurrency } from '@/features/accounts/account-utils'
import { usePayCreditCardInvoice } from '@/features/invoices/hooks/use-pay-credit-card-invoice'
import { getTodayLocalDate, type CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

type Props = {
  invoice: CreditCardInvoiceRow
  userId: string
  remaining: number
  initialPaidAt?: string
  mode: 'advance' | 'settle'
  onClose: () => void
  onPaid: () => void
}

export function InvoicePaymentDialog({
  invoice,
  userId,
  remaining,
  initialPaidAt,
  mode,
  onClose,
  onPaid,
}: Props) {
  const accounts = useQuery({
    queryKey: ['accounts', userId],
    queryFn: () => getAccounts(userId),
  })
  const mutation = usePayCreditCardInvoice(userId)
  const [amount, setAmount] = useState(remaining.toFixed(2))
  const [bankAccountId, setBankAccountId] = useState('')
  const [paidAt, setPaidAt] = useState(initialPaidAt ?? getTodayLocalDate())
  const [validationError, setValidationError] = useState<string | null>(null)
  const isInvoiceSettlement = mode === 'settle'
  const bankAccounts = (accounts.data?.bankAccounts ?? []).filter((account) => account.is_active)
  const selectedBankAccount = bankAccounts.find(
    (account) => account.id === bankAccountId,
  )
  const errorMessage = mutation.error && typeof mutation.error === 'object' && 'message' in mutation.error
    ? String(mutation.error.message)
    : 'Não foi possível registrar o pagamento.'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const paymentAmount = isInvoiceSettlement ? remaining : Number(amount)
    if (!isInvoiceSettlement && !/^\d{1,13}(\.\d{1,2})?$/.test(amount)) {
      setValidationError('Informe um valor positivo válido.')
      return
    }
    if (paymentAmount <= 0) {
      setValidationError('Informe um valor positivo válido.')
      return
    }
    if (paymentAmount > remaining) {
      setValidationError('O pagamento não pode exceder o saldo restante da fatura.')
      return
    }
    if (!bankAccountId) {
      setValidationError('Selecione uma conta bancária.')
      return
    }
    if (!paidAt) {
      setValidationError('Informe a data do pagamento.')
      return
    }
    setValidationError(null)
    try {
      await mutation.mutateAsync({
        invoiceId: invoice.id,
        bankAccountId,
        amount: paymentAmount,
        paidAt: `${paidAt}T12:00:00.000Z`,
      })
      onPaid()
    } catch {
      // The mutation error is displayed in the dialog.
    }
  }

  return (
    <Dialog
      open
      title={isInvoiceSettlement ? 'Pagar Fatura' : 'Registrar pagamento'}
      onOpenChange={(open) => { if (!open && !mutation.isPending) onClose() }}
      className="max-w-md"
    >
      <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
        <p className="text-sm text-muted-foreground">
          Saldo restante: <strong className="text-foreground">{formatCurrency(remaining)}</strong>
        </p>
        {isInvoiceSettlement ? (
          <p className="text-sm">
            Valor para quitar a fatura: <strong>{formatCurrency(remaining)}</strong>
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              O pagamento será abatido desta fatura e não altera o vencimento.
            </p>
            <FormField id="invoice-payment-amount" label="Valor">
              <CurrencyInput
                id="invoice-payment-amount"
                value={amount}
                onValueChange={(value) => { setAmount(value); setValidationError(null) }}
              />
            </FormField>
          </>
        )}
        <FormField id="invoice-payment-account" label="Conta de origem">
          <Select
            id="invoice-payment-account"
            value={bankAccountId}
            options={[
              { value: '', label: accounts.isPending ? 'Carregando contas...' : 'Selecione uma conta' },
              ...bankAccounts.map((account) => ({
                value: account.id,
                label: account.name,
              })),
            ]}
            renderOption={({ option, checked }) => {
              const account = bankAccounts.find(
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
            }}
            leftSection={
              selectedBankAccount ? (
                <BankAccountOptionLogo
                  account={selectedBankAccount}
                  userId={userId}
                />
              ) : undefined
            }
            disabled={accounts.isPending || accounts.isError}
            onValueChange={(value) => { setBankAccountId(value); setValidationError(null) }}
          />
        </FormField>
        <FormField id="invoice-payment-date" label="Data do pagamento">
          <DatePicker id="invoice-payment-date" value={paidAt} onValueChange={(value) => { setPaidAt(value); setValidationError(null) }} />
        </FormField>
        {accounts.isError && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">Não foi possível carregar as contas.</p>
            <Button type="button" variant="outline" onClick={() => void accounts.refetch()}>Tentar novamente</Button>
          </div>
        )}
        {accounts.data && bankAccounts.length === 0 && (
          <p role="alert" className="text-sm text-destructive">Cadastre uma conta bancária ativa para registrar o pagamento.</p>
        )}
        {validationError && <p role="alert" className="text-sm text-destructive">{validationError}</p>}
        {mutation.isError && <p role="alert" className="text-sm text-destructive">{errorMessage}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" disabled={mutation.isPending} onClick={onClose}>Voltar</Button>
          <Button type="submit" disabled={mutation.isPending || accounts.isPending || accounts.isError || bankAccounts.length === 0}>
            {mutation.isPending
              ? 'Registrando...'
              : isInvoiceSettlement
                ? 'Confirmar pagamento'
                : 'Registrar pagamento'}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
