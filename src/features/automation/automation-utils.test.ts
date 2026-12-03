import { describe, expect, it } from 'vitest'
import {
  formatAutomationFieldValue,
  getAutomationResolutionSummary,
} from '@/features/automation/automation-utils'

describe('automation inbox field formatting', () => {
  it('formats transaction values for display', () => {
    expect(formatAutomationFieldValue('tipo_movimento', 'expense')).toBe(
      'Despesa',
    )
    expect(formatAutomationFieldValue('funcao', 'credit')).toBe(
      'Cartão de crédito',
    )
    expect(formatAutomationFieldValue('valor', 249.9)).toContain('249,90')
    expect(formatAutomationFieldValue('data', '2026-12-02')).toBe('02/12/2026')
  })

  it('explains why a card final could not be resolved', () => {
    const summary = getAutomationResolutionSummary({
      resolution_diagnostics: {
        bank_card: {
          input_final: '4255',
          resolved: null,
          candidates: [
            {
              name: 'Nubank',
              bank_account: 'Nubank',
              payment_methods: ['debit'],
              compatible: false,
            },
          ],
        },
        final_missing_fields: ['cartao_final'],
      },
    })

    expect(summary).toEqual([
      'Foram encontrados 1 cartão com final 4255, mas nenhum é compatível com a conta, função ou mapeamento (Nubank (Nubank)).',
    ])
  })

  it('explains when no active credit account is available', () => {
    const summary = getAutomationResolutionSummary({
      resolution_diagnostics: {
        credit_account: {
          required: true,
          bank_account: 'Nubank',
          resolved: null,
          candidates: [],
        },
        final_missing_fields: ['cartao_credito'],
      },
    })

    expect(summary).toEqual([
      'Nenhuma conta de crédito ativa foi encontrada na conta Nubank.',
    ])
  })

  it('does not show diagnostics for candidates created before diagnostics existed', () => {
    expect(getAutomationResolutionSummary({ descricao: 'Compra' })).toEqual([])
  })

  it('distinguishes an ambiguous card final from a missing final', () => {
    const summary = getAutomationResolutionSummary({
      resolution_diagnostics: {
        bank_card: {
          input_final: '4255',
          resolved: null,
          candidates: [
            {
              name: 'Nubank Visa',
              bank_account: 'Nubank',
              payment_methods: ['credit'],
              compatible: true,
            },
            {
              name: 'Nubank Mastercard',
              bank_account: 'Nubank',
              payment_methods: ['credit'],
              compatible: true,
            },
          ],
        },
        final_missing_fields: ['cartao_final'],
      },
    })

    expect(summary).toEqual([
      'O final 4255 corresponde a 2 cartões compatíveis; a seleção ficou ambígua.',
    ])
  })

  it('shows a successfully resolved card while another field is pending', () => {
    const summary = getAutomationResolutionSummary({
      resolution_diagnostics: {
        bank_card: {
          input_final: '4255',
          resolved: {
            name: 'Nubank Visa',
            bank_account: 'Nubank',
          },
          candidates: [
            {
              name: 'Nubank Visa',
              bank_account: 'Nubank',
              payment_methods: ['credit'],
              compatible: true,
            },
          ],
        },
        category: {
          input: 'Transporte',
          expected_type: 'expense',
          resolved: 'Transporte',
          candidates: [
            { name: 'Transporte', type: 'expense', compatible: true },
          ],
        },
        final_missing_fields: ['descricao'],
      },
    })

    expect(summary).toEqual([
      'Final 4255: 1 cartão compatível selecionado (Nubank Visa vinculado à conta Nubank).',
    ])
  })

  it('shows when local matching resolved a field the AI marked missing', () => {
    const summary = getAutomationResolutionSummary({
      resolution_diagnostics: {
        ai_missing_fields: ['cartao_final'],
        final_missing_fields: [],
      },
    })

    expect(summary).toEqual([
      'A IA sinalizou cartão final, mas a resolução local conseguiu preencher esse(s) dado(s).',
    ])
  })
})
