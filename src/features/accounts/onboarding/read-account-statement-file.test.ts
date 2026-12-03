import { describe, expect, it } from 'vitest'
import { readAccountStatementFile } from '@/features/accounts/onboarding/read-account-statement-file'

describe('read account statement file', () => {
  it('extracts CSV rows into local text', async () => {
    const file = new File(
      [
        'Data,Descrição,Valor\n01/12/2026,Pix recebido,"R$ 1.234,56"\n',
      ],
      'extrato.csv',
      { type: 'text/csv' },
    )

    await expect(readAccountStatementFile(file)).resolves.toEqual({
      fileType: 'csv',
      text: 'Data | Descrição | Valor\n01/12/2026 | Pix recebido | R$ 1.234,56',
    })
  })

  it('rejects unsupported extensions and invalid PDF signatures', async () => {
    const unsupported = new File(['conteúdo'], 'extrato.xlsx')
    const invalidPdf = new File(['não é PDF'], 'extrato.pdf')

    await expect(readAccountStatementFile(unsupported)).rejects.toThrow(
      'Selecione um arquivo CSV ou PDF.',
    )
    await expect(readAccountStatementFile(invalidPdf)).rejects.toThrow(
      'O arquivo selecionado não parece ser um PDF válido.',
    )
  })
})
