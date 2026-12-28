<div align="center">

<img src="public/pwa-192x192.png" width="88" alt="Arus logo" />

# Arus — Personal Finance

**Catat pengeluaran, pemasukan, dan aset. Scan struk langsung di HP. Datamu tidak pernah keluar dari perangkat.**

PWA untuk iPhone (Safari → *Add to Home Screen*) · offline · tanpa akun · tanpa server

🔗 **Live:** <https://arus-keuangan.pages.dev>

</div>

---

## 🎬 Demo

<p align="center">
  <img src="docs/demo.gif" width="280" alt="Demo pemakaian Arus" />
</p>

<p align="center">
  ▶️ <a href="docs/demo.mp4"><b>Tonton versi MP4 (60 detik, kualitas lebih tajam)</b></a>
</p>

Isi demo (versi sebelum kartu utama diganti ke *Cash balance*): angka saldo "rolling" saat pindah tab → scroll dashboard (grafik, kategori, statistik) → pilih periode →
tambah pengeluaran manual pakai keypad → **scan struk (OCR di HP)** sampai form terisi otomatis → cari transaksi →
buka aset → kategori → ganti ke **Dark mode**.

> Semua angka di demo & screenshot adalah **data contoh** bawaan aplikasi.

---

## 📱 Tampilan

| | Summary | Grafik | Cash flow | Activity | Kalender | Assets | Target tabungan | Emas per gram | Categories | Settings | Tambah transaksi | Quick add |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Light** | <img src="docs/screenshots/light-summary.png" width="120"/> | <img src="docs/screenshots/light-charts.png" width="120"/> | <img src="docs/screenshots/light-cashflow.png" width="120"/> | <img src="docs/screenshots/light-activity.png" width="120"/> | <img src="docs/screenshots/light-calendar.png" width="120"/> | <img src="docs/screenshots/light-assets.png" width="120"/> | <img src="docs/screenshots/light-goal.png" width="120"/> | <img src="docs/screenshots/light-gold.png" width="120"/> | <img src="docs/screenshots/light-categories.png" width="120"/> | <img src="docs/screenshots/light-settings.png" width="120"/> | <img src="docs/screenshots/light-add-transaction.png" width="120"/> | <img src="docs/screenshots/light-quick-add.png" width="120"/> |
| **Dark** | <img src="docs/screenshots/dark-summary.png" width="120"/> | <img src="docs/screenshots/dark-charts.png" width="120"/> | <img src="docs/screenshots/dark-cashflow.png" width="120"/> | <img src="docs/screenshots/dark-activity.png" width="120"/> | <img src="docs/screenshots/dark-calendar.png" width="120"/> | <img src="docs/screenshots/dark-assets.png" width="120"/> | <img src="docs/screenshots/dark-goal.png" width="120"/> | <img src="docs/screenshots/dark-gold.png" width="120"/> | <img src="docs/screenshots/dark-categories.png" width="120"/> | <img src="docs/screenshots/dark-settings.png" width="120"/> | <img src="docs/screenshots/dark-add-transaction.png" width="120"/> | <img src="docs/screenshots/dark-quick-add.png" width="120"/> |

---

## ✨ Fitur

### 1. Summary (dashboard)
- **Cash balance**: jumlah semua rekening & e-wallet (+ transaksi yang belum masuk rekening) =
  *saldo awal tiap rekening + pemasukan − pengeluaran − setor investasi + tarik investasi*. Transfer antar rekening tidak mengubahnya.
- **Strip rekening**: saldo tiap rekening (BCA, Jago, GoPay, Cash…) bisa digeser; tap untuk membuka rekeningnya.
  Ada penanda **Not in an account** bila masih ada transaksi tanpa rekening.
- Di bawahnya: **net periode ini** (pemasukan − pengeluaran) + label **Saved / Deficit %** (savings rate).
- **Safe to spend today**: berapa yang aman dibelanjakan hari ini sampai gajian berikutnya.
  - **Dengan Spending budget** (misalnya Rp 2.000.000 per periode gajian): sisa budget dibagi sisa hari. Jatah yang tidak terpakai hari ini otomatis menambah jatah hari-hari berikutnya.
  - **Tanpa budget:** saldo semua rekening dikurangi tagihan yang jatuh tempo sebelum gajian dan sisa setoran target tabungan bulan ini, lalu dibagi sisa hari.
  - Jatah harian dibulatkan ke bawah per Rp 1.000.
  - **Angkanya tidak menyusut saat kamu belanja:** ada bar "Spent today", dan peringatan *Over* kalau sudah lewat jatah.
  - **Pembayaran tagihan tidak memakai jatah harian,** karena uangnya sudah disisihkan.
  - **Tap kartunya** untuk melihat rinciannya.
- **Category budgets**: muncul kalau ada kategori yang diberi budget. Tiga kategori yang paling dekat ke batasnya, dengan bar pemakaian dan sisa (atau *Over by* berwarna merah). Periodenya sama dengan *Safe to spend*: dari gajian ke gajian (tanpa tanggal gajian = per bulan). Pembayaran tagihan ikut dihitung.
- **Notifications** (ikon lonceng di header, angka merah = yang belum dibaca): tagihan telat atau jatuh tempo ≤ 3 hari (dengan tombol *Paid*),
  budget kategori yang hampir habis atau lewat, target tabungan yang tertinggal, dan pengingat backup kalau sudah 30 hari (atau belum pernah).
  Tidak disimpan di mana pun: dihitung dari data setiap kali, jadi hilang sendiri setelah diurus.
- **Financial health**: skor 0–100 dengan label *Great / Good / Fair / Needs attention* dan saran untuk bagian terlemah. Empat bagian:
  *Savings rate* 3 bulan terakhir (penuh di 20%), *Emergency fund* (saldo rekening ÷ rata-rata pengeluaran bulanan, penuh di 6 bulan),
  *Debt* (sisa utang ÷ total aset, nol di 50%), dan *Bills & budgets* (tagihan telat dan budget yang lewat). Bagian tanpa data tidak dihitung.
- **Upcoming bills**: tagihan yang jatuh tempo dalam 7 hari (atau tagihan berikutnya). Tombol **Paid** mencatat pengeluarannya dari rekening tagihan itu, lalu memindahkan tagihan ke bulan depan. Ada **Undo**.
- Kartu **Income** & **Expenses** dengan perubahan vs periode sebelumnya (▲▼ + persen, warna *dan* simbol).
- **Saved & invested**: total setoran investasi & target tabungan periode ini + persentase dari pemasukan.
- **Savings goals**: 3 goal teratas dengan progres dan setoran per bulan (lihat bagian 6).
- **Quick add**: kotak chat untuk mencatat dengan mengetik (lihat bagian 3).
- **Quick actions**: *Receipt* (foto struk), *Screenshot* (bukti transfer/e-wallet), *Manual*.
- **Total wealth · as of today**: semua rekening + semua investasi, untung/rugi vs modal,
  bar komposisi per jenis aset.
- **Cumulative trend**: grafik area pemasukan vs pengeluaran kumulatif per hari
  (otomatis jadi grafik batang per bulan bila rentangnya lebih dari 62 hari), tooltip kaca saat disentuh.
- **Cash flow · 6 months**: pemasukan, pengeluaran & net 6 bulan terakhir (termasuk bulan ini, ditandai *so far*),
  selalu 6 bulan tanpa tergantung periode yang dipilih. Tampilan **Chart** (batang In/Out + garis Net) atau **Table**
  (per bulan dengan savings rate, plus baris *Average* & *Total*); pilihan tampilan tersimpan.
- **By category**: donut Out/In, tap irisan untuk melihat nilainya, top 5 kategori + *See all*.
- **Statistik**: rata-rata belanja per hari, jumlah transaksi, pengeluaran terbesar, savings rate + penilaian.
- **Recent**: 5 transaksi terakhir + *See all*.
- **PDF report** (ikon dokumen di kanan atas): laporan A4 lengkap untuk **periode yang dipilih**, dibuat di HP tanpa upload:
  cash balance, income, expenses, net & savings rate vs periode sebelumnya, grafik per hari/bulan, pengeluaran & pemasukan
  per kategori, total wealth, saldo tiap rekening, target tabungan, investasi (emas lengkap dengan gram & harga/gram),
  dan semua transaksi periode itu. Tombol **Share / save PDF** membuka share sheet iOS (Save to Files, WhatsApp, dll.).
- **Pemilih periode**: defaultnya *bulan ini s.d. hari ini*. Kalau tanggal gajian sudah diatur, defaultnya jadi **Since payday** (dari gajian terakhir s.d. hari ini, dibandingkan dengan jumlah hari yang sama sejak gajian sebelumnya). Tab **Quick** (Today, Last 7/30 days, Last month,
  Last 3 months, Year to date), **Month** (satu bulan atau rentang bulan), **Dates** (rentang tanggal bebas di kalender).

- **Ikon mata** di samping judul tiap kartu nominal (Summary & Assets): menyembunyikan angkanya jadi `Rp ••••••`, termasuk di sumbu grafik dan tooltip.
  Ikon mata di kanan atas Summary menutup atau membuka semuanya sekaligus, termasuk di Assets. Defaultnya terlihat.
  Pilihannya diingat di HP. Kartu yang isinya sama (Total wealth, Savings goals, Cash balance ↔ Bank & e-wallet) ikut tersembunyi di kedua layar. Persentase tetap terlihat.

### 2. Activity
- Tombol **List / Calendar** (pilihan terakhir diingat).
- **Kalender**: grid bulan (mulai Senin) yang menampilkan **uang keluar (merah) & masuk (hijau) tiap hari**, warna kotak makin pekat
  untuk hari yang makin boros (*heatmap*), hari ini dilingkari, titik untuk hari yang hanya berisi transfer/investasi.
  - Ringkasan bulan: total **In / Out**, net, jumlah hari aktif, rata-rata keluar per hari.
  - Ganti bulan dengan tombol ‹ › atau **geser kiri/kanan**; tap judul bulan untuk kembali ke hari ini.
  - Tap tanggal → daftar transaksi hari itu (bisa edit / swipe hapus) + tombol **Add on [tanggal]** untuk mencatat di hari itu.
- **List**: semua transaksi dikelompokkan per hari dengan total bersih harian.
- **Pencarian** (merchant, catatan, kategori, nama rekening, atau nominal) + filter **All / Expenses / Income / Investments / Transfers**.
- Tiap baris menampilkan rekeningnya (mis. *Food & Drinks · GoPay*); transfer tampil sebagai **BCA → GoPay** dan tidak dihitung ke total harian.
- **Swipe kiri untuk hapus** dengan tombol yang melebar mengikuti jari + **Undo** di toast.
- Tap transaksi untuk edit; *Show more* per 40 item agar tetap ringan.

### 3. Catat lewat chat (Quick add)
Ketik seperti kirim pesan, misalnya **`kopi 22rb pake gopay`**, lalu Arus menyiapkan kartu konfirmasi:
*Kopi · Food & Drinks · −Rp 22.000 · GoPay · Today* dengan tombol **Save** / **Edit**.
- Dibuka dari kotak **"kopi 22rb pake gopay…"** di Summary dan Activity.
- Parser **offline** (tanpa AI/server), bahasa Indonesia & Inggris:
  - **Nominal**: `22rb`, `22k`, `22 ribu`, `22.000`, `Rp 45.000`, `1,5jt`, `12.5 juta`, `goceng`, `ceban`, `dua puluh lima ribu`.
  - **Jenis**: pengeluaran (default), pemasukan (`gaji`, `dapat`, `masuk`, `fee`, `bonus`…),
    **transfer** (`top up gopay 100rb dari bca`, `transfer 1jt dari bca ke jago`, `tarik tunai 500rb` → ke rekening Cash),
    investasi (`beli bitcoin 500rb`, `jual bbca 2jt` bila nama asetnya ada).
  - **Rekening**: nama rekening, merek, atau `cash / tunai`, dengan kata `pake / via / dari / ke / masuk`.
    Kalau tidak disebut, dipakai rekening terakhir (ditandai *last used*).
  - **Tanggal**: `kemarin`, `kemarin lusa`, `3 hari lalu`, `senin`, `minggu lalu`, `tgl 15`, `14/12`, plus `pagi / siang / sore / malam`.
  - **Kategori otomatis** dari kata kunci kategori + kosakata chat (`makan siang`, `ngopi`, `ojol`, `parkir`, `wifi`, `kondangan`…).
- Beberapa transaksi sekaligus: `makan siang 35rb, es teh 5rb dan parkir 2rb` → tiga kartu + **Save all**.
- **Edit** membuka form lengkap yang sudah terisi; **Undo** di kartu yang sudah tersimpan.
- Bagian yang belum ketemu (nominal / rekening tujuan transfer) ditandai, tombol Save menunggu sampai lengkap.

### 4. Tambah / edit transaksi
- Tipe **Expense / Income / Invest / Transfer** (setoran ke target tabungan punya layar sendiri, lihat bagian 6) (Invest punya sub-pilihan **Deposit / Withdraw**).
- Pilihan rekening **Paid from / Received in** berupa kartu kecil berisi saldo; default = rekening terakhir dipakai.
- **Transfer** antar rekening (mis. top up GoPay dari BCA, tarik tunai): pilih *From* & *To*, plus pratinjau saldo sesudahnya.
- **Keypad besar** khusus angka (termasuk `000`), nominal tampil besar dengan pemisah ribuan.
- Chip kategori (atau chip aset untuk Invest) + tombol **New** untuk membuat kategori/aset tanpa keluar form.
- Merchant/sumber, tanggal, jam, catatan, **lampiran foto** (dikompresi otomatis).
- Pratinjau Invest: "nilai aset → nilai baru".
- Hapus dengan konfirmasi dua kali tap + Undo.

### 5. Scan struk & screenshot (OCR di perangkat)
- Ambil foto struk (kamera) atau pilih screenshot (GoPay, OVO, DANA, m-banking, dll).
- OCR **Tesseract.js** bahasa **Indonesia + Inggris**, berjalan **100% di HP**; gambar tidak di-upload.
- Pra-proses gambar: skala, grayscale, contrast stretch, **auto-invert untuk screenshot dark mode**.
- Parser pintar:
  - **Total**: membedakan `TOTAL / GRAND TOTAL / TOTAL BAYAR` dari `Subtotal`, `Tunai`, `Kembali`, `PPN`, `PB1`,
    `Diskon`, `Total item`, dll.; membaca label & angka yang terpisah baris.
  - **Tanggal & jam**: format angka & nama bulan (ID/EN), menolak tanggal masa depan / terlalu lama.
  - **Merchant**: daftar merchant terkenal, label "Pembayaran ke / Merchant", atau baris teratas yang bermakna.
  - **Jenis**: deteksi pemasukan (mis. "transfer masuk", "diterima dari").
  - **Kategori otomatis** dari kata kunci tiap kategori (bisa diedit).
- **Rekening otomatis**: jika nama rekeningmu (mis. *GoPay*, *BCA*) muncul di struk/screenshot, transaksi langsung ditautkan ke rekening itu.
- Form terisi otomatis dengan banner *Filled from receipt*, info field yang tidak ditemukan, dan teks hasil scan.
- Opsi **Auto-save after scan** (langsung tersimpan + toast *Edit*). Scan bisa dibatalkan kapan saja.
- Data OCR (±8 MB) diunduh sekali lalu di-cache → scan berikutnya **jalan offline**.

### 6. Target tabungan (Savings goals)
- Buat goal (mis. **Trip to Japan**, **Laptop**, **Dana darurat**) dari template atau sendiri: nama, ikon, warna,
  **target**, **tanggal target** (bulan; preset 6 bulan / 1 tahun / 2 tahun, atau tanpa deadline) dan **sudah terkumpul** sebelum pakai Arus.
- Tiap goal menampilkan **% tercapai** (cincin progres), sisa, dan **berapa yang perlu disisihkan per bulan**
  (sisa ÷ bulan tersisa, dibulatkan ke Rp 1.000; nilai bulan ini tidak berubah saat kamu menyetor).
- Status **On track / Behind / Past deadline / Reached**, dibandingkan garis lurus dari awal sampai deadline.
  Tanpa deadline: perkiraan selesai dari rata-rata setoran 3 bulan terakhir.
- **Deposit** dari rekening (uang keluar dari rekening, disimpan di goal) dan **Withdraw** kembali ke rekening,
  dengan tombol cepat *This month* / *All the rest* / *Everything*. Riwayat setoran bisa diedit atau dihapus.
- Uang di goal tetap dihitung di **Total wealth** (grup *Savings goals*) dan di **Saved & invested**.
- Tampil di **Summary** (3 goal teratas) dan **Assets**; setoran tampil di Activity sebagai *Deposit · Trip to Japan*.
- Lewat chat juga bisa: `nabung 500rb buat japan`, `setor laptop 1jt dari jago`, `tarik 2jt dari laptop ke bca`.
- Hapus goal → setorannya ikut dihapus, uangnya kembali ke rekening asal.

### 7. Assets: rekening, e-wallet & investasi
- **Total wealth** = semua rekening + target tabungan + semua investasi, dengan rincian *Bank & e-wallet*, *Savings goals* dan *Investments*.
  Kalau ada utang, judulnya jadi **Net worth** (aset dikurangi sisa utang) dan baris *Debts* muncul di rinciannya; kartu di Summary juga ikut.
- **Debts**: pinjaman, kartu kredit, paylater, atau utang ke teman. Isi total utang dan yang sudah dibayar sebelum pakai Arus;
  sisa dan progresnya dihitung dari pengeluaran yang terhubung ke utang itu. **Instalment** per bulan (opsional) otomatis jadi tagihan bulanan
  dengan pengingat dan tombol *Paid*, lalu berhenti sendiri saat lunas. Tombol **Pay** membayar cicilannya, atau membuka form pengeluaran
  yang sudah terisi kalau tidak ada cicilan bulanan. Hapus utang → pembayarannya tetap ada sebagai pengeluaran biasa.
- **Pilih bank/e-wallet** dari grid **logo asli** (BCA, BRI, Mandiri, BNI, BSI, Jago, SeaBank, blu, CIMB, Jenius, Permata, Danamon, BTN, OCBC, GoPay, OVO, DANA, ShopeePay, LinkAja, dll.):
  nama, jenis, dan warnanya terisi otomatis. Rekening lama otomatis dapat logo dari namanya.
- **Bank & e-wallet**: daftar rekening (jenis **Bank / E-wallet / Cash**, warna, saldo awal) dengan saldo yang
  dihitung otomatis dari transaksi. Tap rekening untuk edit, **Transfer**, atau tambah transaksi dari rekening itu.
  Hapus rekening → transaksinya tetap ada, hanya jadi *Not in an account*.
- **Not in an account**: transaksi lama yang belum punya rekening; tap untuk memindahkan semuanya ke satu rekening sekaligus.
- Investasi per jenis: Savings, Time Deposits, Gold, Stocks, Mutual Funds, Crypto, Bonds & SBN, Property, Other
  (jenis bisa ditambah sendiri).
- **Model terhubung**: setoran ke aset = transaksi *Invest → Deposit* (cash berkurang, nilai & modal aset bertambah);
  penarikan = *Withdraw*.
- Per aset: nilai sekarang, modal (cost), untung/rugi %, catatan; tombol **Deposit / Withdraw** di kartu aset.
- Total aset, total modal, gain/loss keseluruhan.
- **Emas per gram**: nyalakan **Track in grams** (otomatis menyala untuk jenis *Gold*), isi **gram** dan **harga per gram**
  (mis. harga buyback hari ini). Nilai = gram × harga/gram, jadi cukup update harganya saat harga emas berubah.
  Setiap **Deposit** mencatat gram yang dibeli (`Grams bought`) dan menampilkan harga per gram yang kamu bayar;
  daftar **Purchases & sales** menunjukkan tiap pembelian dengan harga beli/gram, nilainya hari ini dan untung/ruginya,
  plus rata-rata harga beli. Juga bisa lewat chat: `beli emas 1 gram 1,5jt dari bca`, `jual emas 0,5 gr 790rb masuk jago`.

### 8. Categories
- Tab **Expense / Income / Assets**, jumlah pemakaian tiap kategori.
- **Drag untuk mengurutkan** (urutan tersimpan).
- Edit nama, warna (12 warna + pemilih warna bebas), ikon (grid Iconsax), dan **kata kunci** untuk auto-kategori scan.
- **Budget per period** (gajian ke gajian) untuk kategori pengeluaran (opsional): bar sisa budget tampil di bawah nama kategori.
- Hapus kategori → transaksinya jadi *Uncategorized* (tidak ikut terhapus).

### 9. Settings
- **Appearance**: Light / Dark (default Light, tanpa kedipan putih saat buka).
- **Budget & reminders**:
  - **Payday:** tanggal 1–31, untuk tanggal yang tidak ada di bulan pendek dipakai hari terakhir bulan itu.
  - **Spending budget:** batas belanja dari gajian ke gajian berikutnya (nominal Rp, ada pilihan cepat Rp 1–5 jt). Pembayaran tagihan tidak dihitung.
  - **Monthly bills:** nama, jumlah, tanggal jatuh tempo, kategori, dan rekening pembayar. Bisa dijeda atau dihapus. Pembayaran yang sudah tercatat tetap tersimpan.
  - **Daily reminder to log:** jam bisa diatur.
  - **Bill reminders:** pengingat tagihan.
  - **Di aplikasi iOS:** semuanya jadi notifikasi yang dijadwalkan di HP, tanpa server: 14 hari ke depan, dan tagihan diingatkan H-1 dan di hari jatuh tempo jam 09.00.
  - **Di PWA (iOS 16.4+, dibuka dari Home Screen):** nyalakan **Push notifications**. Pengingat yang sama dikirim lewat server kecil di Cloudflare (`functions/api/push` + worker `push/`, database D1). Server hanya menyimpan langganan push, jam, jenis pengingat, dan nomor tagihan; nama dan nominal diisi di HP oleh `public/push-sw.js`.
- **Scanning**: Auto-save after scan.
- **Security**: **PIN lock** 4 digit (terkunci saat dibuka & setelah 1 menit di background), Change PIN.
- **Data**: **Backup JSON** (termasuk foto, rekening, target tabungan & tagihan), **Restore** (backup lama otomatis diubah: Starting cash → rekening *Cash*),
  **Export CSV** (dengan kolom *Account* & *To account*, siap dibuka di Excel/Sheets),
  hapus semua transaksi.
- **Sample data**: muat / hapus data contoh (data milikmu tidak ikut terhapus).
- **About**: versi, status terpasang (Installed), status penyimpanan persisten.
- Kartu panduan **install ke Home Screen** (hanya muncul di Safari iOS) & **pengingat backup** (jika >30 hari).

- **Books** (beberapa buku, mis. *Personal* dan *Bisnis*): tiap buku punya rekening, transaksi, kategori, budget, tagihan, dan utangnya sendiri
  (satu database IndexedDB per buku: `arus` untuk buku utama, `arus-book-<id>` untuk lainnya). Ganti buku dari nama buku di atas judul Summary
  (muncul kalau ada lebih dari satu buku) atau dari Settings → Books; aplikasi memuat ulang dengan data buku itu. Buku baru kosong dengan kategori bawaan.
  **PIN dan pengingat** (harian, tagihan, push) mengikuti buku utama; tagihan di buku lain tetap muncul di lonceng Summary saat buku itu dibuka.
  Cadangan berlaku per buku. Hapus buku → seluruh datanya terhapus dari HP.

### 10. PWA & offline
- Bisa di-install ke Home Screen iPhone, tampil fullscreen (standalone) dengan ikon & splash sendiri.
- **Service worker** (Workbox): semua file aplikasi di-cache → dibuka tanpa internet.
- Notifikasi **"A new version of Arus is ready · Update"** saat ada versi baru (cek tiap jam).
- Meminta **persistent storage** agar data tidak dibersihkan browser.

---

## 🎨 UI / UX

| Aspek | Detail |
|---|---|
| **Gaya visual** | Palet **"Lagoon"**: teal & cyan, koral untuk pengeluaran, hijau untuk pemasukan. |
| **Light mode** | Latar **gradien sutra putih** (lipatan kain halus), kartu **kaca bening** (frosted glass) dengan sheen. |
| **Dark mode** | Latar **sutra teal gelap**, kartu kaca gelap transparan bergaris tipis, aksen pill cyan dengan teks gelap — terinspirasi dashboard CRM "glass". |
| **Tipografi** | **Figtree** (variable, self-hosted), mirip gaya aplikasi investasi modern: label tipis abu-abu, nominal **tebal** dengan "Rp" tipis, angka **tabular** (lebar digit sama, tidak "goyang"). |
| **Sudut & kaca** | Tetap *liquid glass*, dengan radius lebih kecil (kartu 18px, tile 14px, kotak kecil 12px) agar terlihat lebih rapi. |
| **Logo bank & e-wallet** | Logo asli 27 bank/e-wallet disimpan di `public/logos` (WebP/SVG, ±170 KB total), jadi tampil offline tanpa API. Logo adalah merek dagang milik pemiliknya masing-masing dan hanya dipakai untuk menandai rekening milikmu. |
| **Ikon** | **Iconsax** varian Bulk/Linear (tab aktif Bulk). |
| **Angka rolling** | Setiap angka utama berputar ke atas digit-per-digit seperti slot/kode saat layar dibuka, dan hanya digit yang berubah yang berputar saat nilainya berubah. |
| **Gerak** | Spring ala iOS (framer-motion): pill tab & segmented control meluncur, sheet bawah bisa di-*drag* untuk menutup, kartu hero dengan cahaya yang "mengalir" pelan. |
| **Interaksi** | Swipe-to-delete + Undo, keypad angka khusus, chip kategori, toast dengan aksi, dua kali tap untuk hapus. |
| **Navigasi** | Tab bar kaca melayang: Summary · Activity · Assets · Categories · Settings; tombol **+** di setiap layar. |
| **Ergonomi iPhone** | Safe-area (notch & home indicator), target sentuh ≥ 44 pt. |
| **Aksesibilitas** | Hormati **Reduce Motion**, informasi tidak hanya lewat warna (▲▼, label In/Out), teks alternatif untuk pembaca layar, kontras teks dijaga di kedua tema. |
| **Preview desktop** | Dibuka di laptop, aplikasi tampil di dalam **bingkai iPhone** (iframe 393×852) supaya mudah dicoba. |

---

## 🔒 Privasi & data

- Tidak ada akun, tidak ada server, tidak ada analytics. Hosting hanya menyajikan file aplikasi (HTML/JS/ikon).
- Semua data disimpan di **IndexedDB** di perangkat (via Dexie). Orang lain yang membuka link hanya melihat
  aplikasi kosong miliknya sendiri.
- Karena data hanya ada di HP, **rutin Backup** (Settings → Data) dan simpan file-nya di iCloud Drive/Files.
  Menghapus aplikasi dari Home Screen ikut menghapus datanya.
- PIN adalah layar privasi (hash bersalt), bukan enkripsi database.

---

## 🧱 Tech stack

| Bagian | Teknologi |
|---|---|
| UI | React 19, TypeScript, Vite 8 |
| Styling | Tailwind CSS 4 + CSS variables (token tema light/dark) |
| Animasi | framer-motion |
| Data | Dexie 4 (IndexedDB) + `useLiveQuery` |
| Grafik | Recharts 3 |
| PDF | jsPDF + jspdf-autotable (dimuat saat membuat laporan) |
| OCR | Tesseract.js 7 (`ind` + `eng`), di-host sendiri di `/tesseract` |
| PWA | vite-plugin-pwa (Workbox, `generateSW`), @vite-pwa/assets-generator |
| Ikon & font | iconsax-react, @fontsource-variable/figtree, logo bank/e-wallet asli |
| Test | Vitest (123 tes: parser struk, parser chat, saldo, target tabungan, emas, cash flow) |
| Hosting | Cloudflare Pages |

---

## 🗂️ Struktur folder

```
src/
├── main.tsx              # bootstrap: tema, font, DB, bingkai HP di desktop
├── App.tsx               # tab, transisi layar, lock screen, update prompt
├── index.css             # token tema (light/dark), surface kaca, sutra, hero
├── PhoneFrame.tsx        # bingkai iPhone untuk preview di laptop
├── screens/              # Summary, Activity, Assets, Categories, Settings
├── components/
│   ├── summary/          # BalanceCard, AssetCard, TrendChart, CategoryDonut, StatGrid, PeriodPicker…
│   ├── ui/               # Sheet, Keypad, SegmentedControl, TabBar, Toast, RollingNumber, Form…
│   ├── LockScreen.tsx, PinPad.tsx, UpdatePrompt.tsx
├── editors/              # TxForm, AccountForm, AssetForm, CategoryForm, ScanSheet, ChatSheet, Goal* + context
├── db/                   # skema Dexie, operasi (ops.ts), kategori default, data contoh
├── hooks/                # useAccounts, useBalances, useCategories, useSetting, cache live query
└── lib/
    ├── receipt/          # parse.ts (total/tanggal/merchant), categorize.ts, parse.test.ts
    ├── chat/             # parse.ts: "kopi 22rb pake gopay" → transaksi (+ tes)
    ├── ocr.ts            # worker Tesseract + pra-proses gambar
    ├── goals.ts          # progres goal, setoran per bulan, status (+ tes)
    ├── accounts.ts       # saldo per rekening, transfer, cocokkan rekening dari teks (+ tes)
    ├── stats.ts          # totals, tren, kategori, ringkasan kekayaan
    ├── period.ts         # rentang periode & periode sebelumnya
    ├── backup.ts         # backup/restore JSON & export CSV
    ├── theme.ts          # System/Light/Dark
    └── pin.ts, files.ts, format.ts, icons.ts, motion.ts
docs/                     # demo.gif, demo.mp4, screenshots
DEPLOY.md                 # panduan hosting & install di iPhone
```

---

## 🚀 Menjalankan

```bash
npm install
npm run dev        # http://localhost:5173 (juga bisa dibuka dari HP di Wi-Fi yang sama)
npm test           # tes parser struk
npm run build      # hasil di dist/
npm run preview    # coba hasil build + service worker di http://localhost:4173
npm run icons      # buat ulang ikon PWA dari public/logo.svg
```

Data OCR (`public/tesseract`) disalin otomatis dari `node_modules` saat `dev`/`build`.

### Deploy

Lihat **[DEPLOY.md](DEPLOY.md)** (Cloudflare Pages / Vercel). Ringkasnya:

```powershell
npm run build
npx wrangler@4 pages deploy dist --project-name arus-keuangan --branch main
```

### Pasang di iPhone

1. Buka <https://arus-keuangan.pages.dev> di **Safari**.
2. **Share** → **Add to Home Screen** → **Add**.
3. Buka dari ikon di Home Screen, lalu lakukan satu kali scan selagi online agar OCR siap dipakai offline.
4. Settings → **Remove sample data**, lalu tab **Assets → Bank & e-wallet → Add** untuk menambah rekening & saldo awalnya,
   dan mulai catat data sendiri.

### Aplikasi Android (Play Store)

Build web yang sama, dibungkus Capacitor (folder `android/`). Build-nya juga di **GitHub Actions**: [`.github/workflows/android.yml`](.github/workflows/android.yml).

- **Setiap push ke `main`:** tes, buat APK uji (`arus-test-apk` di Artifacts), compile versi rilis, lalu APK-nya dipakai di emulator Android 14 dan 16 oleh [`android/smoke.mjs`](android/smoke.mjs).
- **Tag versi** atau **Run workflow → Signed bundle:** buat `.aab` bertanda tangan untuk Play Console. Butuh 3 *repository secret*; caranya di [`docs/play-store.md`](docs/play-store.md).

Yang khusus Android:
- **Tombol kembali** menutup sheet teratas, lalu kembali ke Summary, lalu keluar.
- **Simpan berkas** (cadangan, CSV, PDF) lewat layar *Save as* sistem; PDF juga bisa dibagikan.
- **Pengingat** memakai alarm tidak presisi (bisa telat beberapa menit), jadi tidak perlu izin alarm.
- **Cadangan cloud Google** dimatikan, supaya datanya tetap di HP.

### Aplikasi iOS (App Store)

Versi App Store memakai build web yang sama, dibungkus [Capacitor](https://capacitorjs.com) (folder `ios/`).
Semua build iOS berjalan di **GitHub Actions** (runner macOS), jadi tidak perlu Mac. Lihat [`.github/workflows/ios.yml`](.github/workflows/ios.yml).

- **Setiap push ke `main`:** tes, build web, lalu compile aplikasi iOS untuk simulator. Ini untuk memastikan build native tidak rusak.
- **Tag versi** (`git tag v1.2.0 && git push origin v1.2.0`) atau **Run workflow → Upload to TestFlight:** sign, archive, lalu upload ke App Store Connect.

  Butuh 4 *repository secret*:
  - `APPLE_TEAM_ID`
  - `ASC_KEY_ID`
  - `ASC_ISSUER_ID`
  - `ASC_KEY_P8`: API key App Store Connect, role **Admin**

  Sertifikat dan profile dibuat otomatis oleh cloud signing Xcode.

Perbedaan versi native dengan PWA:
- **Ekspor file:** backup dan laporan PDF dibagikan lewat *share sheet* iOS (`@capacitor/share`).
- **Tema:** status bar mengikuti tema terang/gelap.
- **Haptic:** ada getaran halus saat transaksi tersimpan.
- **Update:** service worker tidak dipakai, karena update datang lewat App Store.

Data PWA **tidak** pindah otomatis ke aplikasi App Store. Pindahkan lewat Settings → **Back up** di PWA, lalu **Restore** di aplikasi.

Setelah mengubah kode web, jalankan `npm run build && npx cap sync`.

---

## ⚠️ Batasan

- Data tidak tersinkron antar perangkat (sengaja: lokal saja). Pindah HP = Backup → Restore.
- Akurasi OCR bergantung pada kualitas foto; selalu cek hasil sebelum menyimpan (kecuali Auto-save aktif).
- iOS bisa menghapus data situs web yang lama tidak dibuka bila **tidak** di-install ke Home Screen — selalu pakai versi yang di-install.
