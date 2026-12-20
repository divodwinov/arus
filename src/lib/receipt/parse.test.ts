import { describe, expect, it } from 'vitest'
import { defaultCategories } from '../../db/defaults'
import { categorize } from './categorize'
import { amountsInLine, findDate, parseAmount, parseReceipt, splitLines } from './parse'

const NOW = new Date(2026, 11, 20, 15, 0) // 20 Dec 2026, 15:00

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()

describe('parseAmount', () => {
  it.each([
    ['45.000', 45000],
    ['45,000', 45000],
    ['Rp45.000', 45000],
    ['Rp 45.000,-', 45000],
    ['Rp. 45.000', 45000],
    ['45.000,00', 45000],
    ['45,000.00', 45000],
    ['1.234.567', 1234567],
    ['1,234,567', 1234567],
    ['45000', 45000],
    ['45.0O0', 45000], // OCR read a zero as the letter O
    ['l2.500', 12500], // OCR read 1 as l
  ])('%s → %d', (raw, expected) => {
    expect(parseAmount(raw)).toBe(expected)
  })

  it('rejects non-numbers', () => {
    expect(parseAmount('TOTAL')).toBeNull()
    expect(parseAmount('12.34.5')).toBeNull()
  })
})

describe('amountsInLine', () => {
  it('ignores dates and times on the line', () => {
    expect(amountsInLine('14/12/2026 19:21 TOTAL 45.000').map((h) => h.value)).toEqual([45000])
  })
  it('reads "Rp" amounts with a space after the separator', () => {
    expect(amountsInLine('Total Rp 1. 250.000').map((h) => h.value)).toEqual([1250000])
  })
  it('does not treat 12.500 as a time', () => {
    expect(amountsInLine('PB1 12.500').map((h) => h.value)).toEqual([12500])
  })
})

describe('findDate', () => {
  const d = (text: string) => findDate(splitLines(text), NOW)
  it.each([
    ['14/12/2026 19:21', at(2026, 12, 14, 19, 21), true],
    ['14-12-26 08:05:33', at(2026, 12, 14, 8, 5), true],
    ['Tanggal: 14.12.2026', at(2026, 12, 14), false],
    ['2026-12-14 10:00', at(2026, 12, 14, 10, 0), true],
    ['Senin, 14 Des 2026 · 19.21', at(2026, 12, 14, 19, 21), true],
    ['14 Desember 2026, 07:45 WIB', at(2026, 12, 14, 7, 45), true],
    ['3 Agt 2026', at(2026, 8, 3), false],
    ['5 Dec 2026', at(2026, 12, 5), false],
  ])('%s', (text, expected, hasTime) => {
    expect(d(text)).toEqual({ date: expected, hasTime })
  })

  it('ignores dates in the future (e.g. an expiry date)', () => {
    expect(d('Berlaku s/d 31/12/2027\n18/12/2026 10:00').date).toBe(at(2026, 12, 18, 10, 0))
  })
  it('returns null without a date', () => {
    expect(d('TOTAL 45.000')).toEqual({ date: null, hasTime: false })
  })
})

describe('parseReceipt — real-world layouts', () => {
  it('Indomaret receipt', () => {
    const text = `
      INDOMARET
      PT INDOMARCO PRISMATAMA
      JL. KEMANG RAYA NO 12 JAKARTA
      NPWP 01.337.994.6-092.000
      14.12.2026-19:21 2D41-008/KASIR01/01
      AQUA 600ML          2   3.500    7.000
      INDOMIE GRG         5   3.100   15.500
      TELUR AYAM 10S      1  24.500   24.500
      HARGA JUAL :                    47.000
      TOTAL DISC :                     2.000
      TOTAL ITEM 8
      TOTAL BELANJA :                 45.000
      TUNAI :                         50.000
      KEMBALI :                        5.000
      PPN : 4.459
      TERIMA KASIH, SELAMAT BELANJA KEMBALI`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(45000)
    expect(r.amountConfidence).toBe('high')
    expect(r.merchant).toBe('Indomaret')
    expect(r.date).toBe(at(2026, 12, 14, 19, 21))
    expect(r.type).toBe('expense')
  })

  it('Alfamart receipt with OCR noise', () => {
    const text = `
      ALFAMART
      PT.SUMBER ALFARIA TRIJAYA, TBK
      ALFA TOWER JL.JALUR SUTERA BARAT
      Bon 1A23-4567  Kasir : RINA
      BERAS SLP 5KG      1  72,900
      MINYAK GORENG 2L   1  38,500
      Total Item         2
      T0TAL BELANJA    111,4OO
      Tunai            150,000
      Kembalian         38,600
      Tgl. 18-12-2026 09:12:44 V.2026.12`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(111400)
    expect(r.merchant).toBe('Alfamart')
    expect(r.date).toBe(at(2026, 12, 18, 9, 12))
  })

  it('restaurant bill with service and tax', () => {
    const text = `
      WARUNG SAMBAL BAKAR
      Jl. Tebet Raya 21, Jakarta Selatan
      Telp 021-8301234
      Meja 12   Pax 3
      15/12/2026        20:41
      Ayam Bakar x2        70.000
      Es Teh Manis x3      24.000
      Nasi Putih x3        18.000
      Subtotal            112.000
      Service 5%            5.600
      PB1 10%              11.760
      Total               129.360
      Cash                150.000
      Change               20.640`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(129360)
    expect(r.merchant).toBe('Warung Sambal Bakar')
    expect(r.date).toBe(at(2026, 12, 15, 20, 41))
  })

  it('e-wallet payment screenshot (amount on the next line)', () => {
    const text = `
      09:41
      Pembayaran berhasil
      Rp45.000
      Pembayaran ke
      KOPI KENANGAN - TEBET
      Detail transaksi
      Harga
      Rp45.000
      Biaya layanan
      Rp0
      Total pembayaran
      Rp45.000
      Waktu
      19 Des 2026, 08:15
      ID Transaksi
      A-1234567890`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(45000)
    expect(r.amountConfidence).toBe('high')
    expect(r.merchant).toBe('Kopi Kenangan')
    expect(r.date).toBe(at(2026, 12, 19, 8, 15))
  })

  it('screenshot read as a label column and a value column', () => {
    const text = `
      Pembayaran berhasil
      Rp32.500
      Pembayaran ke
      KOPI KENANGAN - TEBET
      Harga
      Biaya layanan
      Total pembayaran
      Waktu
      Metode
      Rp32.500
      Rp0
      Rp32.500
      19 Des 2026, 08:15
      GoPay`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(32500)
    expect(r.amountConfidence).toBe('high')
  })

  it('labelled merchant in a QRIS screenshot', () => {
    const text = `
      Transaksi Berhasil
      Merchant
      Toko Roti Pak Budi
      Total Bayar Rp 32.500
      17 Desember 2026 16:20`
    const r = parseReceipt(text, NOW)
    expect(r.merchant).toBe('Toko Roti Pak Budi')
    expect(r.amount).toBe(32500)
  })

  it('incoming bank transfer is income', () => {
    const text = `
      m-Transfer
      Transfer Masuk
      Diterima dari
      RAKA PRATAMA
      Nominal
      Rp 350.000,00
      16/12/2026 19:10:02`
    const r = parseReceipt(text, NOW)
    expect(r.type).toBe('income')
    expect(r.amount).toBe(350000)
    expect(r.date).toBe(at(2026, 12, 16, 19, 10))
  })

  it('falls back to the largest amount when no total label is found', () => {
    const text = `
      Toko Sinar Jaya
      Sabun 12.000
      Sikat gigi 18.500
      Pasta gigi 21.000
      51.500`
    const r = parseReceipt(text, NOW)
    expect(r.amount).toBe(51500)
    expect(r.amountConfidence).toBe('low')
  })

  it('does not take phone numbers or NPWP as the total', () => {
    const text = `
      Apotek Sehat
      Telp 0812 3456 7890
      NPWP 01.337.994.6-092.000
      Paracetamol 12.000`
    expect(parseReceipt(text, NOW).amount).toBe(12000)
  })

  it('returns nothing useful for unrelated text', () => {
    const r = parseReceipt('hello world', NOW)
    expect(r.amount).toBeNull()
    expect(r.date).toBeNull()
  })
})

describe('categorize', () => {
  const cats = defaultCategories().map((c, i) => ({ ...c, id: i + 1 }))
  const idOf = (name: string, type = 'expense') => cats.find((c) => c.name === name && c.type === type)!.id

  it('matches a known merchant name', () => {
    expect(categorize(cats, 'expense', 'Indomaret', '')).toBe(idOf('Groceries'))
    expect(categorize(cats, 'expense', 'Kopi Kenangan', '')).toBe(idOf('Food & Drinks'))
    expect(categorize(cats, 'expense', 'Kimia Farma', '')).toBe(idOf('Health'))
  })

  it('falls back to keywords anywhere in the text', () => {
    expect(categorize(cats, 'expense', 'PT ABC', 'TOKEN LISTRIK 20 DIGIT\nPLN PREPAID')).toBe(idOf('Bills & Utilities'))
  })

  it('merchant beats words found elsewhere', () => {
    // a coffee shop receipt that also mentions "parkir"
    expect(categorize(cats, 'expense', 'Starbucks', 'Gratis parkir 1 jam')).toBe(idOf('Food & Drinks'))
  })

  it('uses whole words only', () => {
    expect(categorize(cats, 'expense', 'Electric Sales Center', '')).toBeNull()
  })

  it('respects the transaction type', () => {
    expect(categorize(cats, 'income', 'BCA', 'Transfer masuk diterima dari Raka')).toBe(idOf('Incoming Transfers', 'income'))
  })

  it('returns null when nothing matches', () => {
    expect(categorize(cats, 'expense', 'Toko Sinar Jaya', 'sabun sikat gigi')).toBeNull()
  })
})
