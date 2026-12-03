import type {
  BankCard,
  CardAccount,
} from '@/features/accounts/accounts-service'
import type { TransactionFormValues } from '@/features/transactions/transaction-form-schema'

type CardPaymentMethod = 'debit' | 'credit' | 'benefit_card'

function isCardPaymentMethod(
  method: string,
): method is CardPaymentMethod {
  return (
    method === 'debit' ||
    method === 'credit' ||
    method === 'benefit_card'
  )
}

export function getBankCardTransactionSelection(
  card: Pick<BankCard, 'bank_account_id' | 'payment_methods'>,
  currentMethod: TransactionFormValues['payment_method'],
  creditAccounts: Pick<
    CardAccount,
    'id' | 'bank_account_id' | 'is_active'
  >[],
) {
  const linkedCreditAccounts = creditAccounts.filter(
    (account) =>
      account.is_active && account.bank_account_id === card.bank_account_id,
  )
  const methods = card.payment_methods.filter(
    (method): method is CardPaymentMethod =>
      isCardPaymentMethod(method) &&
      (method !== 'credit' || linkedCreditAccounts.length > 0),
  )
  const paymentMethod: TransactionFormValues['payment_method'] =
    methods.length === 1
      ? methods[0]
      : methods.some((method) => method === currentMethod)
        ? currentMethod
        : ''
  return {
    financialAccount: `bank:${card.bank_account_id}`,
    paymentMethod,
    creditAccountId:
      paymentMethod === 'credit' && linkedCreditAccounts.length === 1
        ? linkedCreditAccounts[0].id
        : '',
  }
}
