# Investasi: panduan pasang (Vercel + Google Sheets)

Catatan portofolio. Semua data disimpan di folder **Investasi** di Google Drive admin. Harga diperbarui otomatis sekali sehari (sekitar 19.00 WIB) dan kapan saja lewat tombol perbarui.

Ganti `NAMA-SITUS` di panduan ini dengan alamat Vercel kamu.

## 1. Google Cloud (sekali saja)

1. Buka https://console.cloud.google.com dan buat project, misalnya `Investasi`.
2. **APIs & Services > Library**: aktifkan **Google Drive API** dan **Google Sheets API**.
3. **Google Auth Platform** (OAuth consent screen):
   - Audience: **External**.
   - Data Access: tambahkan `.../auth/drive.file`, `openid`, dan `email`.
   - Klik **Publish app** sampai statusnya **In production**. Kalau masih *Testing*, izin login mati tiap 7 hari dan pembaruan harian berhenti.
4. **Clients > Create client**, tipe **Web application**, isi *Authorized redirect URIs*:
   - `https://NAMA-SITUS.vercel.app/api/auth/callback`
   - `http://localhost:8888/api/auth/callback` (untuk mencoba di komputer)
5. Salin **Client ID** dan **Client secret**.

## 2. Vercel

Di terminal, dari folder `vercel-app`:

```
npx vercel login
npx vercel
```

Lalu di dashboard Vercel, di project yang baru dibuat:

1. **Storage > Create > Blob**, pilih akses **Private**, sambungkan ke project ini.
2. **Settings > Environment Variables**, isi:

| Nama | Isi |
|---|---|
| `GOOGLE_CLIENT_ID` | dari langkah 1 |
| `GOOGLE_CLIENT_SECRET` | dari langkah 1 |
| `ADMIN_EMAILS` | email Google admin (`ALLOWED_EMAILS` lama masih dibaca) |
| `SMTP_USER` | alamat Gmail pengirim email |
| `SMTP_PASS` | App Password Gmail itu (lihat di bawah) |
| `SESSION_SECRET` | teks acak (perintah di bawah) |
| `CRON_SECRET` | teks acak lain |
| `EXCHANGERATE_API_KEY` | dari dashboard exchangerate-api |
| `PUBLIC_URL` | `https://NAMA-SITUS.vercel.app` |

**App Password Gmail** (untuk link verifikasi dan lupa password): aktifkan **Verifikasi 2 Langkah** di https://myaccount.google.com/security, lalu buka https://myaccount.google.com/apppasswords, buat satu untuk "Investasi", salin 16 hurufnya ke `SMTP_PASS`. Tanpa ini, daftar dan lupa password nonaktif; masuk dengan Google tetap jalan.

Teks acak bisa dibuat dengan:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

3. Deploy ulang supaya setelan terbaca:

```
npx vercel --prod
```

## 3. Cek sumber harga dari server Vercel

Ini penting: sumber harga sudah diuji dari komputer lokal, tetapi belum dari server Vercel. Di PowerShell:

```
Invoke-RestMethod "https://NAMA-SITUS.vercel.app/api/cron?cek=1" -Headers @{Authorization="Bearer ISI_CRON_SECRET"} | ConvertTo-Json -Depth 5
```

Semua baris harus `"ok": true`. Kalau ada yang `false`, sumber itu kemungkinan memblokir server Vercel.

## 4. Mulai pakai

1. Admin **Masuk dengan Google** lebih dulu. Pertama kali Google akan bertanya dua kali: identitas, lalu izin Drive. Centang izin Drive-nya. Kalau muncul "Google hasn't verified this app", klik **Advanced > Go to Investasi**.
2. Folder yang dibuat di Drive admin:

```
Investasi/
  Pengguna          daftar akun (password tersimpan sebagai hash)
  logo.png
  Data/<username>/
    Portofolio      transaksi, aset, riwayat
    Impor/          file asli yang diunggah
```

Spreadsheet lama **Investasi DB** otomatis dipindah menjadi `Data/<admin>/Portofolio`. Jangan ganti nama atau pindahkan folder-folder ini.

3. Isi riwayat lewat tombol **Impor**:
   - **Bibit:** unduh Transaction History (PDF).
   - **Pluang:** unduh Transaction History Report (CSV).
   - Unggah ulang file yang lebih baru kapan saja; yang sudah ada dilewati. Cek ringkasannya sebelum menyimpan.
4. Reksa dana yang namanya beda dengan Pasardana: buka asetnya, tombol atur, cari, simpan. Obligasi FR non-benchmark: tombol atur, isi harga (% par).

## Akun

- **Admin** (email di `ADMIN_EMAILS`): menu **Lainnya > Anggota** untuk melihat portofolio anggota (hanya baca), mengirim reset password, menonaktifkan akun. **Lainnya > Logo situs** untuk ganti logo.
- **Anggota:** masuk dengan Google, atau **Daftar akun** lalu klik link verifikasi di email.
- Siapa pun yang tahu alamat situs bisa mendaftar. Nonaktifkan akun yang tidak kamu kenal.

## Cara harga dihitung

| Jenis | Sumber | Nilai |
|---|---|---|
| Saham ID, Saham US, ETF | Yahoo Finance | lembar x harga (x kurs untuk US) |
| Reksa dana | Pasardana | unit x NAB (x kurs untuk fund USD) |
| Obligasi FR | PHEI untuk seri benchmark, selain itu manual | nominal x harga / 100 |
| SBN ritel | par 100% | nominal. Harga pasar PHEI hanya info |
| Kupon SBR / ST | DJPPR | mengikuti kupon periode terbaru |

Tulis seri ritel lengkap dengan tenornya (`ORI027T3`, `SR022T5`, `SBR014T2`).

Cron memperbarui harga portofolio sekitar 10.00, 13.00, 16.30, 19.00, dan 04.30 WIB (di paket Hobby bisa meleset sampai 1 jam).

Tab Pantau memakai sumber yang sama, ditambah pencarian Yahoo, harga logam dunia dari Yahoo (futures, dikonversi ke rupiah), dan harga emas Antam dari halaman anekalogam.co.id (harga pengecer). Harga diambil saat tab dibuka: saham dan logam disimpan 15 menit, lainnya 6 jam.

Yahoo, Pasardana, Aneka Logam, PHEI, dan DJPPR bukan API resmi, jadi bisa berubah sewaktu-waktu. Kalau satu gagal, harga terakhir tetap dipakai. Syarat PHEI melarang menyebarkan ulang datanya tanpa izin, jadi pakai aplikasi ini untuk diri sendiri saja.

## Mencoba di komputer

```
npm install
npm run dev        # Google dan harga tiruan, data hilang saat dimatikan
npm run dev:asli   # Google dan harga asli, setelan dari .env.local
npm test
```

Buka http://localhost:8888. Untuk `dev:asli`, lengkapi `.env.local` mengikuti `.env.example` (kosongkan `PUBLIC_URL`).

## Kalau bermasalah

| Gejala | Penyebab |
|---|---|
| `redirect_uri_mismatch` | Alamat di Google Cloud tidak sama persis dengan alamat situs |
| "Sesi login kedaluwarsa" terus | Situs dibuka lewat alamat yang berbeda dari `PUBLIC_URL` |
| "Pengiriman email belum disetel" | `SMTP_USER` / `SMTP_PASS` kosong atau belum deploy ulang |
| "Izin Google Drive sudah dicabut" | Admin masuk lagi dengan Google |
| "Terjadi masalah di server" saat login | Blob store belum disambungkan. Lihat **Logs** di Vercel |
| Diminta login ulang tiap minggu | Consent screen masih *Testing* |
| Ubah Environment Variables tidak terasa | Belum deploy ulang |
