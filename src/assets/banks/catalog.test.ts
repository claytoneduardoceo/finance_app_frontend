import { describe, expect, it } from 'vitest'
import {
  findBankLogoKey,
  getBankLogoAsset,
  searchBankLogoKeys,
} from './catalog'

describe('bank logo catalog', () => {
  it('resolves logo files by lowercase image key and includes its background color', () => {
    const logo = getBankLogoAsset('NU')

    expect(logo).toMatchObject({
      backgroundColor: '#f4f4f4',
    })
    expect(logo?.src).toEqual(expect.any(String))
  })

  it('returns undefined for unknown image keys', () => {
    expect(getBankLogoAsset('unknown-bank')).toBeUndefined()
  })

  it('matches bank names and aliases without matching them inside unrelated words', () => {
    expect(findBankLogoKey('Conta principal Nubank')).toBe('nu')
    expect(findBankLogoKey('BTG Pactual')).toBe('btg-pacutal')
    expect(findBankLogoKey('Internet banking')).toBeUndefined()
  })

  it('searches display names and catalog keys', () => {
    expect(searchBankLogoKeys('Nubank')).toContain('nu')
    expect(searchBankLogoKeys('nu')).toContain('nu')
  })
})
