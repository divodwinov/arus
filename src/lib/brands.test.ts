import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BRANDS, brandOf, matchBrand } from './brands'

describe('matchBrand', () => {
  it('finds brands by name or alias', () => {
    expect(matchBrand('BCA')?.id).toBe('bca')
    expect(matchBrand('Tabungan BCA')?.id).toBe('bca')
    expect(matchBrand('GoPay utama')?.id).toBe('gopay')
    expect(matchBrand('Livin')?.id).toBe('mandiri')
    expect(matchBrand('Bank Jago')?.id).toBe('jago')
    expect(matchBrand('blu by BCA Digital')?.id).toBe('blu')
    expect(matchBrand('DANA')?.id).toBe('dana')
  })
  it('does not guess from ordinary words', () => {
    expect(matchBrand('Dana darurat')).toBeUndefined()
    expect(matchBrand('Dompet')).toBeUndefined()
    expect(matchBrand('Cash')).toBeUndefined()
    expect(matchBrand('Mega tabungan')).toBeUndefined()
  })
  it('respects an explicit choice', () => {
    expect(brandOf({ name: 'BCA', brand: '' })).toBeUndefined()
    expect(brandOf({ name: 'Tabungan', brand: 'jago' })?.id).toBe('jago')
  })
  it('has a logo file for every brand', () => {
    for (const b of BRANDS) expect(existsSync(`public${b.logo}`), b.logo).toBe(true)
  })
})
