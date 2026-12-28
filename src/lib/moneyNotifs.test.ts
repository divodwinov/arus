import { describe, expect, it } from 'vitest'
import { defaultCategories } from '../db/defaults'
import { looksLogged, parseAmount, readCaptures, readNotif, type MoneyNotif } from './moneyNotifs'

const BCA = 'com.bca'
const GOPAY = 'com.gojek.gopay'
const read = (pkg: string, title: string, text: string) => {
  const r = readNotif({ pkg, title, text })
  return r && [r.dir, r.amount, r.title]
}

describe('amounts', () => {
  it.each([
    ['22.000', 22000], ['22,000.00', 22000], ['22.000,00', 22000], ['1.250.000', 1250000], ['150,000', 150000], ['50000', 50000], ['50000.', 50000],
  ])('%s', (raw, v) => expect(parseAmount(raw)).toBe(v))
})

// Written the way these apps phrase things; not copied from real notifications.
describe('money going out', () => {
  it.each([
    [GOPAY, 'Pembayaran berhasil', 'Kamu bayar Rp22.000 ke Kopi Kenangan pakai GoPay.', 22000, 'Kopi Kenangan'],
    [GOPAY, 'GoPay', 'Pembayaran Rp18.500 di WARUNG PADANG SEDERHANA berhasil. Saldo GoPay Rp81.500', 18500, 'Warung Padang Sederhana'],
    [BCA, 'BCA mobile', 'Transaksi QRIS sebesar Rp 45.000,00 di INDOMARET BUAH BATU berhasil.', 45000, 'Indomaret Buah Batu'],
    [BCA, 'Transaksi Debit', 'IDR 150,000.00 telah didebit dari rekening xxx1234 pada 28/12/2026 10:15', 150000, ''],
    ['id.bmri.livin', 'Transfer berhasil', 'Transfer Rp 500.000 ke BUDI SANTOSO telah berhasil', 500000, 'Budi Santoso'],
    ['id.co.bri.brimo', 'BRImo', 'Pembelian token PLN Rp102.500 berhasil. Biaya admin Rp2.500', 102500, ''],
    ['com.jago.digitalBanking', 'Jago', 'You paid Rp35.000 to Bakso Pak Kumis', 35000, 'Bakso Pak Kumis'],
    [BCA, 'BCA mobile', 'm-Transfer BERHASIL 28/12 10:15 Ke 1234567890 BUDI SANTOSO Rp 250.000,00', 250000, 'Budi Santoso'],
    [BCA, 'Catatan Finansial', 'Pengeluaran sebesar IDR 75,000.00 di Kategori Makan & Minum', 75000, 'Makan & Minum'],
    ['com.jago.digitalBanking', 'Uang keluar', 'Rp45.000 dari Kantong Utama untuk Tokopedia', 45000, ''],
    [GOPAY, 'GoPay', 'Kamu berhasil kirim Rp50.000 ke Raka', 50000, 'Raka'],
    ['ovo.id', 'OVO', 'Saldo Rp200.000. Pembayaran Rp12.000 ke Parkir Mall berhasil', 12000, 'Parkir Mall'],
  ])('%s %s: %s', (pkg, title, text, amount, name) => expect(read(pkg, title, text)).toEqual(['out', amount, name]))
})

describe('money coming in', () => {
  it.each([
    [BCA, 'Dana Masuk', 'Transfer masuk Rp 8.000.000,00 dari PT NUSANTARA DIGITAL ke rekening xxx1234', 8000000, 'Pt Nusantara Digital'],
    [GOPAY, 'Uang masuk', 'Kamu menerima Rp50.000 dari Raka Pratama', 50000, 'Raka Pratama'],
    ['id.dana', 'DANA', 'Siti Aminah mengirim Rp75.000 ke kamu', 75000, 'Siti Aminah'],
    [BCA, 'Catatan Finansial', 'Pemasukan sebesar IDR 750,000.00 dari Transfer', 750000, ''],
    ['id.co.bri.brimo', 'BRImo', 'Transaksi masuk Rp 5.000.000 ke rekening 0123xxxx tgl 28/12/2026', 5000000, ''],
    ['id.bni.wondr', 'wondr', 'Yay! Uang Rp100.000 dari ANDI udah masuk ke rekeningmu', 100000, 'ANDI'],
    ['com.bcadigital.blu', 'blu', 'Kamu terima transferan Rp500.000 dari RINA', 500000, 'RINA'],
    ['com.shopee.id', 'Refund', 'Pengembalian dana Rp120.000 telah masuk ke ShopeePay', 120000, ''],
    ['id.co.bankbkemobile.digitalbank', 'SeaBank', 'You received Rp1.000.000 from ANDI', 1000000, 'ANDI'],
  ])('%s %s: %s', (pkg, title, text, amount, name) => expect(read(pkg, title, text)).toEqual(['in', amount, name]))
})

describe('left alone', () => {
  it.each([
    ['OTP', 'Kode OTP 123456 untuk transaksi Rp500.000. Jangan berikan ke siapa pun'],
    ['Promo gajian', 'Yuk belanja! Diskon hingga Rp50.000 pakai GoPay'],
    ['Cashback menanti', 'Dapatkan cashback Rp20.000 tiap bayar pakai QRIS'],
    ['Transaksi gagal', 'Pembayaran Rp22.000 ke Kopi Senja gagal'],
    ['Menunggu pembayaran', 'Segera bayar pesananmu Rp89.000 sebelum 23.59'],
    ['Tagihan', 'Tagihan listrik Rp350.000 jatuh tempo besok'],
    ['Permintaan', 'Budi meminta Rp50.000 dari kamu'],
    ['Pinjaman', 'Ajukan pinjaman sampai Rp10.000.000, cair hari ini'],
    ['Pesanan dikirim', 'Paketmu Rp89.000 sudah dikirim ke alamat'],
    ['GoFood', 'Pesananmu dari Geprek Bensu sudah diantar. Total Rp34.500'],
    ['Info', 'Saldo kamu Rp1.250.000'],
    ['Halo', 'Pembayaran berhasil'],
  ])('%s: %s', (title, text) => expect(readNotif({ pkg: GOPAY, title, text })).toBeNull())
})

describe('review list', () => {
  const categories = defaultCategories().map((c, i) => ({ ...c, id: i + 1 }))
  const accounts = [
    { id: 1, name: 'Tabungan BCA', kind: 'bank' as const },
    { id: 2, name: 'GoPay', kind: 'ewallet' as const },
  ]
  const ctx = { accounts, categories }
  const at = new Date('2026-12-28T10:00:00').getTime()
  const n = (id: number, pkg: string, title: string, text: string, min = 0): MoneyNotif => ({ id, pkg, title, text, at: at + min * 60_000 })
  const catName = (id: number | null) => categories.find((c) => c.id === id)?.name

  it('finds the account and category', () => {
    const { items } = readCaptures([n(1, GOPAY, 'Pembayaran berhasil', 'Kamu bayar Rp22.000 ke Kopi Kenangan')], ctx)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ type: 'expense', amount: 22000, title: 'Kopi Kenangan', accountId: 2 })
    expect(catName(items[0].categoryId)).toBe('Food & Drinks')
  })

  it('a top up seen by both apps is one transfer', () => {
    const { items } = readCaptures([n(1, BCA, 'BCA mobile', 'Top up GoPay Rp100.000 berhasil'), n(2, GOPAY, 'Top up berhasil', 'Saldo GoPay kamu bertambah. Top up Rp100.000 dari BCA', 1)], ctx)
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ ids: [1, 2], type: 'transfer', amount: 100000, accountId: 1, toAccountId: 2 })
  })

  it('a top up seen by one app is still a transfer', () => {
    expect(readCaptures([n(1, BCA, 'BCA mobile', 'Top up GoPay Rp100.000 berhasil')], ctx).items[0]).toMatchObject({ type: 'transfer', accountId: 1, toAccountId: 2 })
    expect(readCaptures([n(2, GOPAY, 'Top up berhasil', 'Top up Rp100.000 dari BCA berhasil')], ctx).items[0]).toMatchObject({ type: 'transfer', accountId: 1, toAccountId: 2 })
  })

  it("someone else's account at a bank I also use is not my own", () => {
    expect(readCaptures([n(1, GOPAY, 'GoPay', 'Kamu berhasil kirim Rp50.000 ke RINA (BCA)')], ctx).items[0]).toMatchObject({ type: 'expense', accountId: 2, toAccountId: null })
  })

  it('Gojek and GoPay reporting one payment is one entry, two coffees are two', () => {
    const pay = 'Pembayaran Rp22.000 ke Kopi Senja berhasil'
    expect(readCaptures([n(1, 'com.gojek.app', 'GoPay', pay), n(2, GOPAY, 'GoPay', pay, 1)], ctx).items).toHaveLength(1)
    expect(readCaptures([n(1, GOPAY, 'GoPay', pay), n(2, GOPAY, 'GoPay', pay, 30)], ctx).items).toHaveLength(2)
  })

  it('without a matching account it asks for one', () => {
    expect(readCaptures([n(1, 'ovo.id', 'OVO', 'Pembayaran Rp12.000 ke Parkir berhasil')], ctx).items[0].accountId).toBeNull()
  })

  it('reports what it skipped, newest first for the rest', () => {
    const { items, skipped } = readCaptures([n(1, GOPAY, 'Promo', 'Diskon Rp50.000'), n(2, GOPAY, 'GoPay', 'Kamu bayar Rp5.000 ke Parkir'), n(3, GOPAY, 'GoPay', 'Kamu bayar Rp9.000 ke Bakso', 5)], ctx)
    expect(skipped).toEqual([1])
    expect(items.map((i) => i.amount)).toEqual([9000, 5000])
  })

  it('warns when it was already logged by hand', () => {
    const [c] = readCaptures([n(1, GOPAY, 'GoPay', 'Kamu bayar Rp22.000 ke Kopi Senja')], ctx).items
    expect(looksLogged(c, [{ type: 'expense', amount: 22000, date: at - 3_600_000, accountId: 2 }])).toBe(true)
    expect(looksLogged(c, [{ type: 'expense', amount: 22000, date: at - 3_600_000, accountId: 1 }])).toBe(false)
  })
})
