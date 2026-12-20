import { describe, expect, it } from 'vitest'
import { DEFAULT_ASSET, DEFAULT_EXPENSE, DEFAULT_INCOME } from '../../db/defaults'
import { parseChat, splitChat, type ChatCtx } from './parse'

const categories = [...DEFAULT_EXPENSE, ...DEFAULT_INCOME, ...DEFAULT_ASSET].map((c, i) => ({ ...c, id: i + 1 }))
const cat = (name: string) => categories.find((c) => c.name === name)!.id

// Sunday 20 December 2026, 17:40
const now = new Date(2026, 11, 20, 17, 40)
const ctx: ChatCtx = {
  categories,
  accounts: [
    { id: 1, name: 'BCA', kind: 'bank' },
    { id: 2, name: 'Tabungan', kind: 'bank', brand: 'jago' },
    { id: 3, name: 'GoPay', kind: 'ewallet' },
    { id: 4, name: 'Dompet', kind: 'cash' },
  ],
  assets: [
    { id: 10, name: 'Bitcoin', categoryId: 99 },
    { id: 11, name: 'BBCA', categoryId: 98 },
    { id: 12, name: 'Antam Gold', categoryId: cat('Gold') },
    { id: 13, name: 'Emergency Fund', categoryId: cat('Savings') },
  ],
  goals: [
    { id: 20, name: 'Trip to Japan' },
    { id: 21, name: 'New laptop' },
    { id: 22, name: 'Dana darurat' },
  ],
  now,
  lastAccountId: 1,
}
const p = (s: string) => parseChat(s, ctx)

describe('amounts', () => {
  it.each([
    ['kopi 22rb', 22_000],
    ['kopi 22 rb', 22_000],
    ['kopi 22 ribu', 22_000],
    ['kopi 22k', 22_000],
    ['kopi 22.000', 22_000],
    ['kopi 22,000', 22_000],
    ['kopi Rp 22.000', 22_000],
    ['kopi rp22000', 22_000],
    ['kopi 22000', 22_000],
    ['bensin 1,5jt', 1_500_000],
    ['laptop 12.5 juta', 12_500_000],
    ['gaji 8jt', 8_000_000],
    ['parkir goceng', 5_000],
    ['es teh ceban', 10_000],
    ['makan dua puluh lima ribu', 25_000],
    ['sewa dua juta lima ratus ribu', 2_500_000],
    ['sumbangan seratus ribu', 100_000],
    ['token listrik sejuta', 1_000_000],
    ['bakso 15rb 2 porsi', 15_000],
  ])('%s → %i', (text, amount) => {
    expect(p(text).amount).toBe(amount)
  })
  it('flags a missing amount', () => {
    expect(p('kopi pake gopay')).toMatchObject({ amount: null, missing: ['amount'] })
  })
})

describe('the reel example', () => {
  it('kopi 22rb pake gopay', () => {
    expect(p('kopi 22rb pake gopay')).toMatchObject({
      type: 'expense',
      amount: 22_000,
      title: 'Kopi',
      categoryId: cat('Food & Drinks'),
      accountId: 3,
      accountGuessed: false,
      dateLabel: null,
      missing: [],
    })
  })
})

describe('type, category and title', () => {
  it('income', () => {
    expect(p('gaji 8jt masuk bca')).toMatchObject({ type: 'income', amount: 8e6, accountId: 1, categoryId: cat('Salary'), title: 'Gaji' })
    expect(p('dapat bonus 2jt')).toMatchObject({ type: 'income', categoryId: cat('Bonus & THR') })
    expect(p('fee desain logo 750rb ke jago')).toMatchObject({ type: 'income', accountId: 2, categoryId: cat('Freelance & Projects') })
  })
  it('expense with filler words removed', () => {
    expect(p('beli bensin 50rb')).toMatchObject({ type: 'expense', title: 'Bensin', categoryId: cat('Transport') })
    expect(p('bayar listrik 300rb via bca')).toMatchObject({ type: 'expense', title: 'Listrik', accountId: 1, categoryId: cat('Bills & Utilities') })
    expect(p('makan siang di warteg 25rb')).toMatchObject({ title: 'Makan siang di warteg', categoryId: cat('Food & Drinks') })
  })
  it('a transfer to a person is an expense', () => {
    expect(p('transfer ke mama 500rb')).toMatchObject({ type: 'expense', title: 'Transfer ke mama' })
  })
  it('falls back to the last-used account', () => {
    expect(p('parkir 5rb')).toMatchObject({ accountId: 1, accountGuessed: true, categoryId: cat('Transport') })
  })
  it('knows the cash account and brand aliases', () => {
    expect(p('bakso 15rb cash').accountId).toBe(4)
    expect(p('bakso 15rb tunai').accountId).toBe(4)
    expect(p('jajan 10rb pake jago').accountId).toBe(2)
  })
})

describe('transfers', () => {
  it('top up', () => {
    expect(p('top up gopay 100rb dari bca')).toMatchObject({ type: 'transfer', accountId: 1, toAccountId: 3, amount: 100_000, missing: [] })
    expect(p('topup gopay 50rb')).toMatchObject({ type: 'transfer', accountId: null, toAccountId: 3, missing: ['account'] })
  })
  it('between accounts', () => {
    expect(p('transfer 1jt dari bca ke jago')).toMatchObject({ type: 'transfer', accountId: 1, toAccountId: 2 })
    expect(p('tf ke gopay 200rb dari jago')).toMatchObject({ type: 'transfer', accountId: 2, toAccountId: 3 })
  })
  it('cash withdrawal goes to the cash account', () => {
    expect(p('tarik tunai 500rb dari bca')).toMatchObject({ type: 'transfer', accountId: 1, toAccountId: 4 })
  })
  it('paying with a wallet is not a transfer', () => {
    expect(p('topup diamond 50rb pake gopay')).toMatchObject({ type: 'expense', accountId: 3 })
  })
})

describe('investments', () => {
  it('deposit into and withdraw from a named asset', () => {
    expect(p('beli bitcoin 500rb pake bca')).toMatchObject({ type: 'invest', assetId: 10, accountId: 1, categoryId: 99 })
    expect(p('jual bbca 2jt masuk jago')).toMatchObject({ type: 'withdraw', assetId: 11, accountId: 2 })
  })
})

describe('dates', () => {
  it('today keeps the current time', () => {
    const d = new Date(p('kopi 20rb').date)
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([20, 17, 40])
  })
  it.each([
    ['kopi 20rb kemarin', 19, 'Yesterday'],
    ['kopi 20rb kemaren', 19, 'Yesterday'],
    ['kopi 20rb kemarin lusa', 18, 'Fri 18 Dec'],
    ['kopi 20rb 3 hari lalu', 17, 'Thu 17 Dec'],
    ['kopi 20rb tgl 15', 15, 'Tue 15 Dec'],
    ['kopi 20rb 14/12', 14, 'Mon 14 Dec'],
    ['kopi 20rb senin', 14, 'Mon 14 Dec'],
    ['kopi 20rb minggu lalu', 13, 'Sun 13 Dec'],
  ])('%s', (text, date, label) => {
    const r = p(text)
    expect(new Date(r.date).getDate()).toBe(date)
    expect(r.dateLabel).toBe(label)
    expect(r.title).toBe('Kopi')
  })
  it('a later date this month means last month', () => {
    const d = new Date(p('kopi 20rb tgl 25').date)
    expect([d.getMonth(), d.getDate()]).toEqual([10, 25])
  })
  it('time of day on past days', () => {
    expect(new Date(p('kopi 20rb kemarin pagi').date).getHours()).toBe(8)
    expect(new Date(p('nasi goreng 20rb kemarin malam').date).getHours()).toBe(19)
  })
})

describe('splitChat', () => {
  it('splits a list where every piece has an amount', () => {
    expect(splitChat('kopi 22rb, parkir 5rb dan bensin 30rb')).toEqual(['kopi 22rb', 'parkir 5rb', 'bensin 30rb'])
    expect(splitChat('kopi 22rb\nparkir 5rb')).toEqual(['kopi 22rb', 'parkir 5rb'])
  })
  it('keeps one entry when the pieces are not all amounts', () => {
    expect(splitChat('nasi, ayam dan es teh 35rb')).toEqual(['nasi, ayam dan es teh 35rb'])
    expect(splitChat('transfer 1jt dari bca ke jago')).toEqual(['transfer 1jt dari bca ke jago'])
  })
})

describe('savings goals', () => {
  it('deposit by a distinctive word of the goal', () => {
    expect(p('nabung 500rb buat japan')).toMatchObject({ type: 'invest', goalId: 20, amount: 500_000, accountId: 1, accountGuessed: true, assetId: null })
    expect(p('setor laptop 1jt dari jago')).toMatchObject({ type: 'invest', goalId: 21, accountId: 2, accountGuessed: false })
    expect(p('sisihkan 300rb ke dana darurat pake gopay')).toMatchObject({ type: 'invest', goalId: 22, accountId: 3 })
    expect(p('transfer 1jt ke japan dari bca')).toMatchObject({ type: 'invest', goalId: 20, accountId: 1 })
  })
  it('withdraw', () => {
    expect(p('tarik 2jt dari laptop ke bca')).toMatchObject({ type: 'withdraw', goalId: 21, accountId: 1 })
  })
  it('only when the message is about saving', () => {
    expect(p('beli laptop 12jt')).toMatchObject({ type: 'expense', goalId: null })
    expect(p('nabung 500rb')).toMatchObject({ goalId: null })
  })
})

describe('gold by gram', () => {
  it('finds the gold asset by name or by "emas", with grams', () => {
    expect(p('beli emas 1 gram 1,5jt dari bca')).toMatchObject({ type: 'invest', assetId: 12, units: 1, amount: 1_500_000, accountId: 1 })
    expect(p('beli antam 2,5 gr 3.9jt')).toMatchObject({ type: 'invest', assetId: 12, units: 2.5, amount: 3_900_000 })
    expect(p('top up gopay 100rb dari bca')).toMatchObject({ type: 'transfer', assetId: null, accountId: 1 })
    expect(p('jual emas 0.5g 790rb masuk jago')).toMatchObject({ type: 'withdraw', assetId: 12, units: 0.5, accountId: 2 })
  })
})
