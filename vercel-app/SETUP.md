# Investasi: panduan pasang (Vercel + Google Sheets)

Catatan portofolio pribadi. Transaksi dan harga disimpan di spreadsheet **Investasi DB** di Google Drive kamu. Harga diperbarui otomatis sekali sehari (sekitar 19.00 WIB) dan kapan saja lewat tombol perbarui.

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
| `ALLOWED_EMAILS` | email Google yang boleh masuk |
| `SESSION_SECRET` | teks acak (perintah di bawah) |
| `CRON_SECRET` | teks acak lain |
| `EXCHANGERATE_API_KEY` | dari dashboard exchangerate-api |
| `PUBLIC_URL` | `https://NAMA-SITUS.vercel.app` |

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

1. Buka situsnya, **Masuk dengan Google**. Kalau muncul "Google hasn't verified this app", klik **Advanced > Go to Investasi**. Itu wajar untuk aplikasi pribadi.
2. Pindahkan data lama: di spreadsheet Apps Script buka tab **Transaksi**, **File > Download > CSV**, lalu di aplikasi pilih tombol **Impor** di Beranda (atau **Lainnya > Impor CSV**).
3. Setelah impor:
   - Reksa dana yang namanya tidak cocok persis akan minta ditautkan: buka asetnya, tekan tombol atur di kanan atas, cari, pilih, simpan.
   - Obligasi FR di luar seri benchmark: buka asetnya, tekan tombol atur di kanan atas, isi harga (% par).
   - Kupon dan jatuh tempo obligasi tidak ada di CSV lama. Isi lewat detail aset.

## Cara harga dihitung

| Jenis | Sumber | Nilai |
|---|---|---|
| Saham ID, Saham US, ETF | Yahoo Finance | lembar x harga (x kurs untuk US) |
| Reksa dana | Pasardana | unit x NAB (x kurs untuk fund USD) |
| Obligasi FR | PHEI untuk seri benchmark, selain itu manual | nominal x harga / 100 |
| SBN ritel | par 100% | nominal. Harga pasar PHEI hanya info |
| Kupon SBR / ST | DJPPR | mengikuti kupon periode terbaru |

Tulis seri ritel lengkap dengan tenornya (`ORI027T3`, `SR022T5`, `SBR014T2`).

Yahoo, Pasardana, PHEI, dan DJPPR bukan API resmi, jadi bisa berubah sewaktu-waktu. Kalau satu gagal, harga terakhir tetap dipakai. Syarat PHEI melarang menyebarkan ulang datanya tanpa izin, jadi pakai aplikasi ini untuk diri sendiri saja.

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
| "Terjadi masalah di server" saat login | Blob store belum disambungkan. Lihat **Logs** di Vercel |
| Diminta login ulang tiap minggu | Consent screen masih *Testing* |
| Ubah Environment Variables tidak terasa | Belum deploy ulang |
