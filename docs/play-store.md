# Arus · Play Console

Copy and answers for Google Play. Character limits are Google's; the counts are checked.

## Steps, in order

1. **Create the developer account** at https://play.google.com/console (one-time registration fee, identity check).
   *Personal* or *organization*: a new personal account must first run a closed test with at least
   [12 testers opted in for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465)
   before Google allows a public release. Collect 15 or so Gmail addresses early.
2. **Make the upload key** (see "Upload key" below) and add the three repository secrets.
3. **Create the app** in Play Console: name, language Indonesian, App, Free.
4. **Get the bundle:** GitHub → Actions → Android → Run workflow → tick *Signed bundle*. Download `arus-play-aab`
   and upload it under Testing → Closed testing. Keep "Play App Signing" on (the default).
5. **Fill in App content** with the answers below, and the store listing.
6. After the 14 days: **Apply for production**, answer the questions about the test, and release.

## App information

| Field | Value |
|---|---|
| App name (max 30) | Arus: Catat Keuangan |
| Package name | com.divodwinov.arus (permanent after the first upload) |
| Default language | Indonesian (id) |
| Category | Finance |
| Price | Free (a free app can't be made paid later) |
| Email | arus.support@gmail.com |
| Website | https://arus-keuangan.pages.dev |
| Privacy policy | https://arus-keuangan.pages.dev/privacy |

## Indonesian (default)

**Short description (max 80)**
Catat keuangan lewat chat atau foto struk. Tanpa akun, tanpa iklan, offline.

**Full description (max 4000)**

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

## English (add the English (United States) translation)

**Short description (max 80)**
Log money by chat or receipt photo. No account, no ads, works offline.

**Full description (max 4000)**

Want to track your money but hate filling in forms? In Arus, just type it like a chat.

TYPE IT LIKE A CHAT
Write "kopi 22rb pake gopay" and Arus fills in the amount, category, account and date. Log several at once, in Indonesian or English.

SNAP THE RECEIPT
Take a photo of a receipt or pick a payment screenshot. The shop, total and date are read on your phone; the image is never uploaded.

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

## App content

| Section | Answer |
|---|---|
| Ads | No ads |
| App access | All functionality is available without special access (no sign-in) |
| Content rating | Category "Utility, Productivity, Communication, or Other"; answer No to everything |
| Target audience | 18 and over |
| Data safety | Doesn't collect or share any user data. Everything stays on the device; the app sends nothing out |
| Financial features | Arus only records what the user types: no real accounts are linked, no loans, payments or trading. That fits "My app doesn't provide any financial features"; read the list in the form before ticking |
| Government / health / news app | No |

## Graphics

- **Icon** 512 × 512: `public/pwa-512x512.png`
- **Feature graphic** 1024 × 500: `docs/play/feature-graphic.png`
- **Phone screenshots:** eight, 1080 × 1920, in `marketing/play-store/` (not in git). Made from real screens with neutral sample names by `marketing/store/`: `capture.cjs`, then `build.cjs android`.

## Upload key

The key proves that an update comes from you. Google can reset a lost upload key, but only after a request, so keep
the file and its password somewhere safe (not in this repository, never in a chat). In Git Bash, outside the project folder:

```bash
openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -keyout key.pem -out cert.pem -subj "//CN=Arus"
openssl pkcs12 -export -inkey key.pem -in cert.pem -name arus-upload -out arus-upload.p12
rm key.pem cert.pem
base64 -w0 arus-upload.p12 > arus-upload.txt
```

Then in GitHub → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| ANDROID_KEYSTORE_B64 | the text in `arus-upload.txt` (delete that file afterwards) |
| ANDROID_KEYSTORE_PASSWORD | the export password you chose |
| ANDROID_KEY_ALIAS | `arus-upload` |

## Test APK

Every push to `main` makes `arus-test-apk` (GitHub → Actions → Android → the run → Artifacts). It installs as a separate
app (`com.divodwinov.arus.test`) next to the Play Store one. Move data between them with Back up and Restore.
