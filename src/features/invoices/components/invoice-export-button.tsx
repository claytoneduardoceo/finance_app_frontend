import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { CreditCardInvoiceRow } from '@/features/invoices/invoice-types'

export function InvoiceExportButton({ invoice, className }: {
  invoice: CreditCardInvoiceRow
  className?: string
}) {
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function exportCsv() {
    setIsExporting(true)
    setError(null)
    try {
      const { downloadInvoiceCsv } = await import('../invoice-csv-export')
      downloadInvoiceCsv(invoice)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível exportar a fatura.')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className={className}>
      <Button type="button" variant="outline" className="w-full"
        disabled={isExporting} onClick={() => void exportCsv()}>
        <Download size={16} aria-hidden="true" />
        {isExporting ? 'Exportando...' : 'Exportar CSV'}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}
