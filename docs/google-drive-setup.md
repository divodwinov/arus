# Google Drive: pendaftaran di Google Cloud

Cadangan ke Google Drive butuh satu **OAuth Client ID** dari Google Cloud (gratis). Tanpa itu, grup *Google Drive* di Settings tidak muncul.

Masuk ke https://console.cloud.google.com dengan akun `arus.support@gmail.com` (supaya terpisah dari akun pribadi).

1. **Buat project**: tombol pemilih project di atas → *New project* → nama `Arus` → *Create*.
2. **Nyalakan Drive API**: *APIs & Services → Library* → cari **Google Drive API** → *Enable*.
3. **Layar izin (Google Auth Platform)**: menu *Google Auth Platform* → *Get started*.
   - App name `Arus`, user support email `arus.support@gmail.com`.
   - Audience: **External**.
   - Contact email: `arus.support@gmail.com`. Setujui kebijakan → *Create*.
   - *Branding*: Application home page `https://arus-keuangan.pages.dev`, privacy policy `https://arus-keuangan.pages.dev/privacy`,
     terms (boleh kosong), authorized domain `arus-keuangan.pages.dev`. **Jangan unggah logo** (logo memicu proses verifikasi).
   - *Data Access* → *Add or remove scopes* → centang `.../auth/drive.file` → *Update* → *Save*.
4. **Buat client**: *Clients → Create client* → type **Web application**, nama `Arus web`.
   - Authorized JavaScript origins: `https://arus-keuangan.pages.dev` dan `http://localhost:5173`
   - Authorized redirect URIs: `https://arus-keuangan.pages.dev/` dan `http://localhost:5173/` (dengan garis miring di akhir)
   - *Create* → salin **Client ID** (berakhiran `.apps.googleusercontent.com`).
5. **Publikasikan**: *Audience* → *Publish app* → *In production*. Scope `drive.file` termasuk *non-sensitive*,
   jadi tidak perlu verifikasi keamanan dari Google. Sebelum dipublikasikan, hanya akun yang ditambahkan di *Test users* yang bisa masuk.

Client ID **bukan rahasia** (ikut terkirim ke browser setiap orang), jadi boleh dikirim di chat. **Client secret jangan** dikirim;
Arus tidak memakainya.

Client ID disimpan di `.env.production` sebagai `VITE_GOOGLE_CLIENT_ID=...`, lalu build dan deploy ulang.

## Batasan

- Hanya versi web (PWA). Google memblokir login di dalam aplikasi iPhone (web view); untuk aplikasi App Store perlu plugin login native terpisah.
- Token berlaku sekitar 1 jam. Setelah itu, *Back up to Google Drive* membuka halaman login Google lagi (biasanya cukup satu tap).
- Cadangannya manual (tombol), bukan otomatis di latar belakang.
