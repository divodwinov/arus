# Memasang Arus di iPhone

Arus adalah aplikasi web (PWA). File aplikasinya perlu ditaruh di hosting HTTPS gratis sekali saja,
lalu dipasang dari Safari ke Home Screen. **Data keuangan Anda tidak pernah di-upload** — semuanya
tersimpan di iPhone (IndexedDB). Hosting hanya menyimpan file aplikasinya (HTML/JS/ikon).

Siapa pun yang membuka URL-nya hanya akan melihat aplikasi kosong miliknya sendiri; data Anda tetap
hanya ada di HP Anda.

> **Sudah online:** <https://arus-keuangan.pages.dev> (Cloudflare Pages, proyek `arus-keuangan`).
>
> Untuk mengupload versi baru setelah ada perubahan (PowerShell, di folder proyek):
>
> ```powershell
> npm run build; $env:NODE_OPTIONS="--use-system-ca"; npx wrangler@4 pages deploy dist --project-name arus-keuangan --branch main --commit-dirty=true
> ```
>
> Aplikasi di iPhone akan menampilkan "A new version of Arus is ready · Update".

---

## 1. Build

Di folder proyek (PowerShell):

```powershell
npm install
npm run build
```

Hasilnya ada di folder **`dist`** (±16 MB, sebagian besar data OCR).

## 2. Upload — pilih salah satu

### A. Cloudflare Pages, upload manual (paling mudah, tanpa Git/CLI) — disarankan

1. Daftar/masuk gratis di <https://dash.cloudflare.com>.
2. **Workers & Pages** → **Create** → tab **Pages** → **Upload assets** (Direct Upload).
3. Isi nama proyek, mis. `arus-keuangan` → **Create project**.
4. Seret **folder `dist`** ke kotak upload → **Deploy site**.
5. Alamatnya jadi `https://arus-keuangan.pages.dev` (nama sesuai yang Anda isi).

File `_headers` di dalam `dist` otomatis dipakai Cloudflare agar update terdeteksi cepat.

### B. Cloudflare lewat CLI

```powershell
npx wrangler pages deploy dist --project-name arus-keuangan
```

(Pertama kali akan membuka browser untuk login.)

### C. Vercel lewat CLI

```powershell
npx vercel --prod
```

Pertama kali: login di browser, jawab pertanyaan setup (biarkan default; `vercel.json` sudah mengatur
build `npm run build` dan output `dist`). Alamatnya mis. `https://arus-keuangan.vercel.app`.

## 3. Pasang di iPhone

1. Buka alamat tadi di **Safari** (harus Safari, bukan Chrome).
2. Tap tombol **Share** (kotak dengan panah ke atas) → **Add to Home Screen** → **Add**.
3. Buka **Arus dari ikon di Home Screen**, bukan dari Safari.
4. Cek **Settings → About → Installed: Yes**.
5. Selagi online, lakukan **satu kali scan** struk/screenshot — data OCR (±8 MB) tersimpan, setelah itu
   scan juga jalan offline.
6. (Opsional) Settings → **Remove sample data**, lalu mulai catat data asli.

## 4. Update aplikasi nanti

Ulangi **Build** lalu upload lagi ke proyek yang **sama** (Cloudflare: proyek → **Create new deployment**
→ seret `dist`; CLI: jalankan perintah yang sama). Saat Arus dibuka berikutnya, muncul notifikasi
**"A new version of Arus is ready · Update"**. Data tidak berubah.

## Penting soal data

- **Jangan ganti alamat** (nama proyek/domain) setelah mulai dipakai — data terikat ke alamat itu.
  Kalau terpaksa pindah: Settings → **Back up** di alamat lama, lalu **Restore** di alamat baru.
- **Jangan hapus ikon Arus** dari Home Screen dan jangan *Clear History and Website Data* di Safari —
  keduanya menghapus data.
- **Back up rutin** (Settings → Back up → simpan ke Files/iCloud Drive). Arus mengingatkan bila sudah
  lebih dari 30 hari. Backup berisi semua transaksi, kategori, aset, dan foto struk.
- Ganti HP: Back up di HP lama → pasang Arus di HP baru → Settings → **Restore from backup**.
- PIN tidak ikut di-backup (diatur ulang per HP). Lupa PIN = harus hapus data aplikasi, jadi simpan backup.
