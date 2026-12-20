import type { Category } from './db'

type Def = Omit<Category, 'id' | 'order'>

const kw = (s: string) => s.split(',').map((k) => k.trim()).filter(Boolean)

export const DEFAULT_EXPENSE: Def[] = [
  {
    name: 'Food & Drinks', icon: 'Reserve', color: '#FF9F6B', type: 'expense',
    keywords: kw('resto, restoran, rumah makan, warung, warteg, cafe, kafe, kopi, coffee, starbucks, kopi kenangan, janji jiwa, fore coffee, mcdonald, mcd, kfc, burger king, pizza hut, solaria, hokben, richeese, bakso, sate, mie, ayam geprek, martabak, gofood, grabfood, shopeefood, padang'),
  },
  {
    name: 'Groceries', icon: 'ShoppingCart', color: '#2DD4BF', type: 'expense',
    keywords: kw('indomaret, alfamart, alfamidi, superindo, hypermart, transmart, lotte mart, lottemart, hero, ranch market, farmers market, grand lucky, giant, pasar, sayur, minimarket, supermarket, toserba, lawson, family mart, circle k'),
  },
  {
    name: 'Transport', icon: 'Car', color: '#4CC9F0', type: 'expense',
    keywords: kw('grab, gojek, gocar, goride, grabcar, grabbike, maxim, indriver, pertamina, shell, spbu, bensin, pertalite, pertamax, solar, parkir, tol, e-toll, krl, commuter line, mrt, lrt, transjakarta, kai, kereta, damri, bluebird, taksi, ojek'),
  },
  {
    name: 'Bills & Utilities', icon: 'Flash', color: '#F6C453', type: 'expense',
    keywords: kw('pln, token listrik, listrik, pdam, air minum, indihome, telkomsel, telkom, xl, axis, indosat, im3, tri, smartfren, by.u, first media, biznet, myrepublic, iconnet, pulsa, paket data, bpjs, pgn, gas'),
  },
  {
    name: 'Online Shopping', icon: 'ShoppingBag', color: '#F472B6', type: 'expense',
    keywords: kw('tokopedia, shopee, lazada, blibli, bukalapak, tiktok shop, zalora, sociolla, jd.id, amazon, aliexpress'),
  },
  {
    name: 'Entertainment', icon: 'VideoPlay', color: '#A78BFA', type: 'expense',
    keywords: kw('netflix, spotify, disney, hotstar, vidio, youtube premium, prime video, xxi, cgv, cinepolis, bioskop, steam, playstation, nintendo, game, karaoke, konser, tiket.com, loket'),
  },
  {
    name: 'Health', icon: 'Health', color: '#FF7A85', type: 'expense',
    keywords: kw('apotek, apotik, kimia farma, k-24, k24, guardian, watsons, century, klinik, rumah sakit, dokter, halodoc, alodokter, prodia, laboratorium, obat, vitamin'),
  },
  {
    name: 'Education', icon: 'Teacher', color: '#60A5FA', type: 'expense',
    keywords: kw('sekolah, kursus, les, spp, kuliah, ukt, universitas, buku, gramedia, periplus, udemy, coursera, ruangguru, zenius, pelatihan, seminar'),
  },
  {
    name: 'Home & Living', icon: 'Home2', color: '#C08457', type: 'expense',
    keywords: kw('ikea, informa, ace hardware, azko, mr diy, depo bangunan, mitra10, perabot, furniture, laundry, sewa, kos, kost, kontrakan, ipl, renovasi'),
  },
  {
    name: 'Installments & Cards', icon: 'Card', color: '#7C8CFF', type: 'expense',
    keywords: kw('cicilan, angsuran, kartu kredit, tagihan kartu, paylater, spaylater, gopaylater, kredivo, akulaku, home credit, kpr, leasing, adira, fif, pinjaman'),
  },
  {
    name: 'Charity & Donations', icon: 'Heart', color: '#34D399', type: 'expense',
    keywords: kw('sedekah, infaq, infak, zakat, donasi, kitabisa, masjid, gereja, amal, baznas, dompet dhuafa, wakaf, kolekte, persembahan'),
  },
  { name: 'Other', icon: 'Category', color: '#94A3B8', type: 'expense', keywords: [] },
]

export const DEFAULT_INCOME: Def[] = [
  { name: 'Salary', icon: 'Briefcase', color: '#34D399', type: 'income', keywords: kw('gaji, salary, payroll, upah, penggajian') },
  { name: 'Freelance & Projects', icon: 'Monitor', color: '#4CC9F0', type: 'income', keywords: kw('freelance, proyek, project, fee, honor, honorarium, invoice, jasa, termin') },
  { name: 'Bonus & THR', icon: 'Gift', color: '#F6C453', type: 'income', keywords: kw('bonus, thr, insentif, komisi, tunjangan, tantiem') },
  { name: 'Investment Returns', icon: 'TrendUp', color: '#7C8CFF', type: 'income', keywords: kw('dividen, bunga, deposito, reksadana, reksa dana, bibit, ajaib, saham, obligasi, sbn, imbal hasil, kupon') },
  { name: 'Sales', icon: 'Shop', color: '#FF9F6B', type: 'income', keywords: kw('penjualan, pesanan selesai, dana penjualan, hasil jualan, pencairan saldo penjual') },
  { name: 'Incoming Transfers', icon: 'MoneyRecive', color: '#2DD4BF', type: 'income', keywords: kw('transfer masuk, dana masuk, diterima dari, received from, kiriman uang, top up masuk') },
  { name: 'Other', icon: 'Category', color: '#94A3B8', type: 'income', keywords: [] },
]

/** Kategori aset untuk tabungan & investasi. */
export const DEFAULT_ASSET: Def[] = [
  { name: 'Savings', icon: 'Bank', color: '#4CC9F0', type: 'asset', keywords: kw('tabungan, rekening, bca, mandiri, bri, bni, jago, seabank, blu, jenius, dana darurat') },
  { name: 'Time Deposits', icon: 'Strongbox', color: '#60A5FA', type: 'asset', keywords: kw('deposito, time deposit') },
  { name: 'Gold', icon: 'Coin1', color: '#F6C453', type: 'asset', keywords: kw('emas, antam, logam mulia, pegadaian, tring, ubs') },
  { name: 'Stocks', icon: 'PresentionChart', color: '#7C8CFF', type: 'asset', keywords: kw('saham, stockbit, ipot, ajaib saham, mirae, bbca, bbri, tlkm, idx') },
  { name: 'Mutual Funds', icon: 'ChartCircle', color: '#2DD4BF', type: 'asset', keywords: kw('reksa dana, reksadana, bibit, pasar uang, bareksa') },
  { name: 'Crypto', icon: 'Bitcoin', color: '#FF9F6B', type: 'asset', keywords: kw('crypto, kripto, bitcoin, btc, ethereum, eth, usdt, indodax, pintu, tokocrypto, binance, reku') },
  { name: 'Bonds & SBN', icon: 'Courthouse', color: '#A78BFA', type: 'asset', keywords: kw('obligasi, sbn, ori, sbr, sukuk, st0') },
  { name: 'Property', icon: 'Buildings', color: '#C08457', type: 'asset', keywords: kw('properti, rumah, tanah, apartemen') },
  { name: 'Other', icon: 'Category', color: '#94A3B8', type: 'asset', keywords: [] },
]

/** Indonesian names from earlier versions → English (database migration v3). */
export const LEGACY_NAME_MAP: Record<string, string> = {
  'expense:Makan & Minum': 'Food & Drinks',
  'expense:Belanja Harian': 'Groceries',
  'expense:Transportasi': 'Transport',
  'expense:Tagihan & Utilitas': 'Bills & Utilities',
  'expense:Belanja Online': 'Online Shopping',
  'expense:Hiburan': 'Entertainment',
  'expense:Kesehatan': 'Health',
  'expense:Pendidikan': 'Education',
  'expense:Rumah & Perabot': 'Home & Living',
  'expense:Cicilan & Kartu': 'Installments & Cards',
  'expense:Sedekah & Donasi': 'Charity & Donations',
  'expense:Lainnya': 'Other',
  'income:Gaji': 'Salary',
  'income:Proyek & Freelance': 'Freelance & Projects',
  'income:Hasil Investasi': 'Investment Returns',
  'income:Investasi': 'Investment Returns',
  'income:Penjualan': 'Sales',
  'income:Transfer Masuk': 'Incoming Transfers',
  'income:Lainnya': 'Other',
  'asset:Tabungan': 'Savings',
  'asset:Deposito': 'Time Deposits',
  'asset:Emas': 'Gold',
  'asset:Saham': 'Stocks',
  'asset:Reksa Dana': 'Mutual Funds',
  'asset:Obligasi & SBN': 'Bonds & SBN',
  'asset:Properti': 'Property',
  'asset:Lainnya': 'Other',
}

export function defaultCategories(): Omit<Category, 'id'>[] {
  return [
    ...DEFAULT_EXPENSE.map((c, i) => ({ ...c, order: i })),
    ...DEFAULT_INCOME.map((c, i) => ({ ...c, order: i })),
    ...DEFAULT_ASSET.map((c, i) => ({ ...c, order: i })),
  ]
}
