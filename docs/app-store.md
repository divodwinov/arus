# Arus · App Store Connect

Copy for App Store Connect. Character limits are Apple's; the counts are checked.

## App information

| Field | Value |
|---|---|
| Name (max 30) | Arus: Catat Keuangan |
| Bundle ID | com.divodwinov.arus |
| SKU | arus-ios |
| Primary language | Indonesian |
| Category | Finance (secondary: Productivity) |
| Price | Free |
| Age rating | 4+ (answer "None" to every question) |
| Privacy Policy URL | https://arus-keuangan.pages.dev/privacy |
| Support URL | https://arus-keuangan.pages.dev/support |
| Support email | arus.support@gmail.com |
| Marketing URL | https://arus-keuangan.pages.dev |
| Copyright | 2026 [your name or business name] |

## Indonesian (primary)

**Subtitle (max 30)**
Catat lewat chat & foto struk

**Promotional text (max 170)**
Ketik "kopi 22rb pake gopay" atau foto struknya, langsung tercatat. Tanpa akun, tanpa iklan, datanya disimpan di HP kamu.

**Keywords (max 100, comma separated, no spaces)**
keuangan,pengeluaran,budget,anggaran,dompet,struk,tabungan,gaji,tagihan,emas,uang,hemat,catatan

**Description (max 4000)**

Pengen mulai nyatet keuangan, tapi males ngisi detailnya? Di Arus, cukup ketik kayak chat.

KETIK KAYAK CHAT
Tulis "kopi 22rb pake gopay" dan Arus mengisi nominal, kategori, rekening, dan tanggalnya. Bisa beberapa sekaligus: "gaji 8jt masuk bca, makan siang 35rb, parkir goceng". Paham rb, jt, goceng, ceban, kemarin, tgl 15, dan nama rekeningmu.

FOTO STRUKNYA
Foto struk atau pilih screenshot bukti transfer. Nama toko, total, dan tanggal terbaca otomatis, langsung di HP. Gambarnya tidak diunggah ke mana pun.

AMAN JAJAN BERAPA HARI INI?
Atur tanggal gajian dan budget per periode. Arus membagi sisanya per hari sampai gajian berikutnya. Jatah yang tidak terpakai hari ini otomatis menambah jatah besok.

BUDGET PER KATEGORI
Kasih batas untuk makan, transport, atau belanja. Bar-nya menunjukkan sisa jatah sampai gajian, dan Arus memberi tahu saat hampir habis atau sudah lewat.

TAGIHAN BULANAN
Listrik, internet, kos, langganan: Arus mengingatkan sehari sebelum jatuh tempo. Tap Paid, dan pengeluarannya tercatat dari rekening yang benar.

SEMUA REKENING, SATU TEMPAT
Bank, e-wallet, dan tunai dengan saldo masing-masing. Transfer antar rekening, top up, dan tarik tunai tidak dihitung sebagai pengeluaran.

UTANG DAN CICILAN
Pinjaman, kartu kredit, paylater, atau utang ke teman: lihat sisa utang dan catat cicilannya. Kekayaan bersihmu dihitung otomatis dari aset dikurangi utang.

ASET DAN TARGET TABUNGAN
Emas dihitung per gram lengkap dengan untung-ruginya, investasi, dan target tabungan dengan setoran per bulan.

SKOR KESEHATAN KEUANGAN
Satu angka 0-100 dari porsi yang kamu sisihkan, dana darurat, utang, serta tagihan dan budget, lengkap dengan rinciannya.

PISAHKAN UANG PRIBADI DAN BISNIS
Buat beberapa buku. Tiap buku punya rekening, transaksi, budget, dan tagihannya sendiri.

SEMUA PENGINGAT DI SATU TEMPAT
Lonceng di halaman utama mengumpulkan tagihan yang dekat, budget yang hampir habis, dan target yang tertinggal.

LIHAT POLANYA
Ringkasan per periode, kalender pengeluaran harian, cash flow 6 bulan, pengeluaran per kategori, dan laporan PDF yang bisa dibagikan.

PRIVASI DULU
- Tanpa akun dan tanpa iklan
- Catatanmu disimpan di HP, bukan di server
- Bisa dipakai offline
- Ikon mata untuk menyembunyikan semua nominal
- Kunci PIN, cadangan JSON, dan ekspor CSV

## English (add the English (U.S.) localization)

**Subtitle (max 30)**
Log money by chat or receipt

**Promotional text (max 170)**
Type "lunch 35k" or snap the receipt and it's logged. No account, no ads, and your data stays on your phone.

**Keywords (max 100)**
budget,expense,spending,tracker,money,receipt,scanner,savings,bills,salary,gold,wallet,finance

**Description**

Want to track your money but hate filling in forms? In Arus, just type it like a chat.

TYPE IT LIKE A CHAT
Write "kopi 22rb pake gopay" and Arus fills in the amount, category, account and date. Log several at once, in Indonesian or English.

SNAP THE RECEIPT
Take a photo of a receipt or pick a payment screenshot. The shop, total and date are read on your iPhone; the image is never uploaded.

SAFE TO SPEND TODAY
Set your payday and a budget per pay period. Arus splits what's left over the days until payday, and what you don't spend today is added to tomorrow.

CATEGORY BUDGETS
Set a limit for food, transport or shopping. A bar shows what's left until payday, and Arus tells you when a budget is nearly used up or over.

MONTHLY BILLS
Get a reminder the day before a bill is due, then tap Paid to log it from the right account.

ALL YOUR ACCOUNTS
Banks, e-wallets and cash with their own balances. Transfers, top-ups and cash withdrawals don't count as spending.

DEBTS AND INSTALMENTS
Loans, credit cards, pay later or money owed to a friend: see what's left and log each payment. Your net worth is worked out from assets minus debts.

ASSETS AND GOALS
Gold by the gram with its gain or loss, investments, and savings goals with a monthly amount.

FINANCIAL HEALTH SCORE
One number from 0 to 100, based on how much you keep, your emergency fund, your debts, and your bills and budgets, with the breakdown.

KEEP PERSONAL AND BUSINESS APART
Create several books, each with its own accounts, transactions, budgets and bills.

EVERY ALERT IN ONE PLACE
The bell on the home screen collects bills coming up, budgets running low and goals falling behind.

SEE THE PATTERN
Summary by period, a daily spending calendar, 6-month cash flow, spending by category, and a shareable PDF report.

PRIVACY FIRST
No account, no ads, your records stay on your device, works offline, an eye button to hide every amount, PIN lock, JSON backup and CSV export.

## App Privacy (App Store Connect → App Privacy)

Answer **"No, we do not collect data from this app."** The iPhone app stores everything on the device, reads receipts on the device, and schedules reminders as local notifications; it sends nothing to a server. (Web Push is only in the web version.)

The same answer is in the app's privacy manifest, `ios/App/App/PrivacyInfo.xcprivacy`: no tracking, no collected data, and one required-reason API (file timestamps, reason C617.1, used by the Filesystem plugin for exports and backups). Update that file if a new plugin needs another reason.

## Notes for App Review

> Arus needs no sign-in. On first launch it shows sample data so every screen can be tried; it can be removed in Settings → Remove sample data.
> To try the main features: tap the "kopi 22rb pake gopay…" box on Summary and send a sentence such as "lunch 35k"; tap Receipt to scan a receipt photo (read on-device); Settings → Payday and Spending budget for the "Safe to spend today" card; Settings → Monthly bills for bill reminders (local notifications); Assets → Debts for loans and instalments; Settings → Books → Add book for a separate, empty book.
> All data stays on the device. The app works offline.

## Before submitting

- The app's own screens are in English; the listing above is in Indonesian first. That's allowed, but users will see English inside the app.
- Screenshots: eight for the 6.9" iPhone, 1320 × 2868, in `marketing/app-store/` (not in git). Made from real screens with neutral sample names by `marketing/store/`: `capture.cjs`, then `build.cjs ios`. App Store Connect scales them for smaller iPhones.
- App Preview video: 15–30 s. The 73 s film is for social media; it needs a 30 s cut.
- Export compliance: answered in Info.plist (`ITSAppUsesNonExemptEncryption` = NO).
