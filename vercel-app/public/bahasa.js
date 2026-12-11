// Bahasa tampilan: teks Indonesia adalah kuncinya; yang belum ada di kamus tampil apa adanya.
export let bahasa = 'id';
try { if (localStorage.getItem('inv_bahasa') === 'en') bahasa = 'en'; } catch { }
export const LOKAL = bahasa === 'en' ? 'en-US' : 'id-ID';

const EN = {
  // menu & umum
  'Beranda': 'Home', 'Portofolio': 'Portfolio', 'Transaksi': 'Transactions', 'Pantau': 'Markets', 'Lainnya': 'More', 'Anggota': 'Members',
  'Menu utama': 'Main menu', 'Catat transaksi': 'Record transaction', 'Impor riwayat': 'Import history', 'Ganti bahasa': 'Change language', 'Ganti tema': 'Change theme',
  'Tutup': 'Close', 'Simpan': 'Save', 'Kembali': 'Back', 'Coba lagi': 'Try again', 'Semua': 'All', 'Beli': 'Buy', 'Jual': 'Sell', 'Dividen': 'Dividend',
  'Pemasukan': 'Income', 'Impor': 'Import', 'Batalkan': 'Undo', 'Tambah catatan': 'Add a note', 'Menyimpan…': 'Saving…',
  // jenis aset (isi spreadsheet tetap Indonesia)
  'Saham': 'Stocks', 'Reksa Dana': 'Mutual Funds', 'Obligasi': 'Bonds', 'Saham ID': 'ID Stocks', 'Saham US': 'US Stocks', 'Obligasi FR': 'FR Bonds', 'SBN Ritel': 'Retail Bonds',
  'Logam': 'Metals', 'Saham/ETF': 'Stocks/ETF', 'belum ada di bursa': 'not listed yet',
  // halaman masuk
  'Saham & ETF': 'Stocks & ETFs', 'Indonesia dan Amerika': 'Indonesia and US', 'Reksa dana': 'Mutual funds', 'Pasar uang sampai saham': 'Money market to equity', 'FR dan SBN ritel': 'Government and retail bonds',
  'Semua investasimu, satu angka.': 'All your investments, one number.', 'Buat akun baru.': 'Create a new account.', 'Lupa password?': 'Forgot password?', 'Buat password baru.': 'Create a new password.',
  'Masuk dengan Google': 'Sign in with Google', 'atau pakai akun': 'or use an account', 'Username atau email': 'Username or email', 'Masuk': 'Sign in', 'Daftar akun': 'Create account',
  'Nama': 'Name', 'Minimal 8 karakter, berisi huruf dan angka.': 'At least 8 characters, with letters and numbers.',
  'Portofolio disimpan di Google Drive admin, dan admin bisa melihatnya.': "Your portfolio is stored in the admin's Google Drive, and the admin can see it.",
  'Daftar': 'Sign up', 'Sudah punya akun': 'I already have an account', 'Isi email akunmu. Kami kirim link untuk membuat password baru.': "Enter your account email. We'll send a link to set a new password.",
  'Kirim link': 'Send link', 'Password baru': 'New password', 'Simpan password': 'Save password',
  // beranda & portofolio
  'Halo,': 'Hello,', 'Total aset': 'Total assets', 'Kupon {n}/bln': 'Coupons {n}/mo', '{n} aset': 'Assets: {n}', 'dari modal {n}': 'on {n} invested', 'Belum ada transaksi': 'No transactions yet',
  'Tampilkan nominal': 'Show amounts', 'Sembunyikan nominal': 'Hide amounts', 'Perbarui harga': 'Refresh prices',
  'Untung/rugi sejak catatan terakhir': 'Gain/loss since last record', 'Untung/rugi 30 hari': '30-day gain/loss',
  'Pertumbuhan': 'Growth', 'Modal disetor': 'Money invested', 'Nilai': 'Value', 'Modal': 'Invested', 'Garis nilai muncul setelah tercatat di dua hari berbeda.': 'The value line appears after records on two different days.',
  '1 bln': '1 mo', '3 bln': '3 mo', '1 thn': '1 yr', 'Grafik muncul setelah ada transaksi di tanggal sebelum hari ini.': 'The chart appears once there is a transaction dated before today.',
  'Alokasi': 'Allocation', 'target {n}%': 'target {n}%', 'selisih disembunyikan': 'difference hidden', 'sudah pas': 'on target', 'kurang {n}': 'short {n}', 'lebih {n}': 'over {n}',
  'Belum ada aset untuk dihitung.': 'No assets to calculate yet.', 'Ubah target': 'Edit target', 'Atur target': 'Set target', 'Target': 'Target',
  'Tentukan angka yang ingin kamu capai, lalu pantau progresnya di sini.': 'Set the amount you want to reach and track your progress here.', 'Buat target': 'Set a target',
  'dari {n}': 'of {n}', ' pada {n}': ' by {n}', 'Target sudah tercapai.': 'Target reached.', 'Perlu sekitar {n} per bulan selama {b} bulan, tanpa menghitung imbal hasil.': 'About {n} per month for {b} months, not counting returns.', 'Kurang {n}.': '{n} to go.', 'Ubah': 'Edit',
  'perkiraan kupon': 'estimated coupon', 'Lengkapi data ini supaya jadwal kuponnya muncul:': 'Complete these to see the coupon schedule:', 'Jadwal kupon muncul kalau kamu punya obligasi atau SBN.': 'The coupon schedule appears once you hold bonds.',
  'Pemasukan berikutnya': 'Upcoming income', 'Sudah diterima:': 'Received so far:', 'kupon': 'coupon rate', 'jatuh tempo': 'maturity', 'isi {n}': 'add {n}', ' dan ': ' and ',
  'Mulai dari sini': 'Start here', 'Unggah PDF dari Bibit atau CSV dari Pluang. Semua transaksi lama masuk sekaligus.': 'Upload a Bibit PDF or Pluang CSV to bring in all past transactions at once.',
  'Catat pembelian': 'Record a purchase', 'Isi satu per satu: saham, ETF, reksa dana, FR, atau SBN.': 'Add one by one: stocks, ETFs, mutual funds, or bonds.', 'Tentukan angka tujuan dan porsi tiap jenis aset.': 'Choose a goal and the share of each asset type.',
  'Aset kamu': 'Your assets', 'Cari aset': 'Search assets', 'Paling untung': 'Top gainers', 'Paling turun': 'Top losers', 'Transaksi terakhir': 'Recent transactions',
  'Belum ada yang bisa dianalisis. Impor riwayat atau catat pembelian dulu.': 'Nothing to analyse yet. Import your history or record a purchase first.',
  'Pemasukan diterima': 'Income received', 'Pemasukan per bulan': 'Income per month', 'Belum ada catatan. Dividen dari impor Pluang masuk ke sini; kupon bisa kamu catat lewat Catat transaksi, pilih Pemasukan.': 'No records yet. Dividends imported from Pluang show up here; record coupons via Record transaction, then Income.',
  'Perkiraan kupon': 'Estimated coupons', 'Perkiraan kupon per bulan': 'Estimated coupons per month', 'Sebelum pajak, belum tentu sama persis dengan yang masuk rekening.': 'Before tax; may differ from what reaches your account.', 'Muncul setelah ada obligasi atau SBN dengan kupon dan jatuh tempo.': 'Appears once you have a bond with a coupon rate and maturity.',
  'Jadwal kupon terdekat': 'Next coupons', 'Jatuh tempo': 'Maturity', '{n} dalam 12 bulan': '{n} over 12 months',
  // daftar & transaksi
  'isi harga': 'add price', 'perlu ditautkan': 'needs linking', 'belum ada harga': 'no price yet', 'belum di bursa': 'not listed',
  'Tidak ada aset yang cocok.': 'No matching assets.', 'Belum ada aset.': 'No assets yet.', 'Aset': 'Asset', 'Untung / rugi': 'Gain / loss', 'Porsi': 'Share',
  'pemasukan': 'income', 'unit': 'units', 'lembar': 'shares', 'beli {n}': 'bought {n}', 'jual {n}': 'sold {n}', 'masuk {n}': 'received {n}',
  'Tidak ada transaksi yang cocok.': 'No matching transactions.', 'Belum ada transaksi di sini.': 'No transactions here yet.', 'Cari kode atau nama': 'Search code or name',
  'Tahun {n}': 'Year {n}', 'Pembelian': 'Purchases', 'Penjualan': 'Sales', 'Jumlah transaksi': 'Number of transactions', 'Transaksi baru': 'New transaction',
  // lainnya
  'Siapa saja yang punya akun': 'Who has an account', 'Logo situs': 'Site logo', 'Ganti logo di halaman masuk dan beranda': 'Change the logo on the sign-in and home pages',
  'Buka spreadsheet': 'Open spreadsheet', 'Folder Investasi di Google Drive': 'Investasi folder in Google Drive', 'Muat ulang': 'Reload', 'Ambil data terbaru': 'Fetch the latest data', 'Keluar': 'Sign out',
  'Kembali ke punyaku': 'Back to mine', 'Portofolio {n}': "{n}'s portfolio",
  // detail aset
  'sudah tidak dipegang': 'no longer held', 'Aset ini tidak ada.': 'This asset does not exist.', 'Perkiraan kupon per bulan, sebelum pajak': 'Estimated monthly coupon, before tax',
  'Kupon': 'Coupon', '{n}% per tahun': '{n}% a year', 'belum diisi': 'not set', 'Sisa waktu': 'Time left', '{n} tahun': '{n} years', '{n} hari': '{n} days', 'sudah jatuh tempo': 'matured', 'Harga pasar PHEI': 'PHEI market price',
  '{n} belum ada di Yahoo Finance, jadi nilainya masih sebesar modal. Kalau ini saham IPO, harga dan grafiknya terisi sendiri setelah tercatat. Kalau bukan, cek lagi penulisan kodenya.': '{n} is not on Yahoo Finance yet, so it is valued at cost. If this is an IPO, price and chart fill in once it lists. Otherwise check the code.',
  'Memuat grafik…': 'Loading chart…', 'Reksa dana ini belum ditautkan ke Pasardana, jadi belum ada NAB dan grafiknya.': 'This fund is not linked to Pasardana yet, so it has no NAV or chart.', 'Tautkan sekarang': 'Link now', 'Atur aset': 'Asset settings',
  'NAB per unit': 'NAV per unit', 'Harga': 'Price', 'Belum ada': 'None yet', 'Untung': 'Gain', 'Nilai nominal': 'Face value', 'Dipegang': 'Held', ' unit': ' units', ' lembar': ' shares', 'Harga beli': 'Buy price', 'Harga beli rata-rata': 'Average buy price',
  'Terendah 1 tahun': '1-year low', 'Tertinggi 1 tahun': '1-year high', 'Rentang hari ini': "Today's range", 'Rentang 1 tahun': '1-year range', 'Jenis': 'Type', 'Sumber harga': 'Price source', 'Kurs USD': 'USD rate', 'Riwayat': 'History',
  'Data grafik belum cukup.': 'Not enough chart data.', 'dari NAB sebelumnya': 'from previous NAV', 'hari ini': 'today', 'Bursa': 'Exchange', 'Manajer investasi': 'Fund manager', 'Bank kustodian': 'Custodian bank', 'Volume': 'Volume',
  'Menampilkan data tersimpan. {n}': 'Showing saved data. {n}', '{n} harga diperbarui': '{n} prices updated', '{n} harga diperbarui, {g} gagal. {p}': '{n} prices updated, {g} failed. {p}',
  'Baris ini diketik manual tanpa ID. Hapus di spreadsheet.': 'This row was typed by hand without an ID. Delete it in the spreadsheet.', 'Transaksi {n} dihapus': 'Transaction {n} deleted', 'Baris tanpa ID: ubah di spreadsheet.': 'Row without ID: edit it in the spreadsheet.', 'Pemasukan {k} {n}': 'Income {k} {n}', 'Hapus': 'Delete',
  // grafik
  'Grafik harga, terakhir {n}': 'Price chart, latest {n}', 'buka': 'open', 'tinggi': 'high', 'rendah': 'low', 'tutup': 'close', 'modal': 'invested', 'Alokasi aset': 'Asset allocation',
  // form
  'Kode IDX, misalnya BBCA.': 'IDX code, e.g. BBCA.', 'Ticker, misalnya AAPL.': 'Ticker, e.g. AAPL.', 'ETF bursa Amerika, misalnya QQQM. ETF Indonesia pilih Saham ID.': 'US-listed ETF, e.g. QQQM. For Indonesian ETFs choose ID Stocks.',
  'Ketik minimal 3 huruf, lalu pilih dari daftar.': 'Type at least 3 letters, then pick from the list.', 'Seri, misalnya FR0109.': 'Series, e.g. FR0109.', 'Seri dengan tenornya, misalnya ORI027T3 atau SBR014T2.': 'Series with tenor, e.g. ORI027T3 or SBR014T2.',
  'Mencari…': 'Searching…', 'syariah': 'sharia', 'Tidak ditemukan. Coba kata yang lebih pendek.': 'Not found. Try a shorter word.',
  'Nama reksa dana': 'Fund name', 'Seri': 'Series', 'Kode saham atau ETF': 'Stock or ETF code', 'Kode': 'Code', 'Nilai nominal (Rp)': 'Face value (Rp)', 'Unit penyertaan': 'Units', 'Lembar': 'Shares', 'Jumlah': 'Amount',
  'Total diterima (Rp)': 'Total received (Rp)', 'Kupon / dividen diterima (Rp)': 'Coupon / dividend received (Rp)', 'Total dibayar (Rp)': 'Total paid (Rp)', 'Jual semua ({n})': 'Sell all ({n})', 'Pakai harga sekarang: {n}': 'Use current price: {n}',
  '{n} lot': '{n} lots', '{n} per unit': '{n} per unit', '{n} per lembar': '{n} per share', 'Simpan perubahan': 'Save changes', 'Catat pemasukan': 'Record income', 'Ubah transaksi': 'Edit transaction', 'Hapus transaksi': 'Delete transaction',
  'Tanggal': 'Date', 'Jam': 'Time', 'Kupon (% per tahun)': 'Coupon (% a year)', 'Catatan': 'Note', 'Jenis aset': 'Asset type',
  'Isi nama reksa dananya': 'Enter the fund name', 'Isi kodenya': 'Enter the code', 'Pilih reksa dananya dari daftar': 'Pick the fund from the list', 'Isi jumlahnya': 'Enter the amount', 'Isi total rupiahnya': 'Enter the total in rupiah',
  'Tersimpan. {n}': 'Saved. {n}', 'Perubahan disimpan': 'Changes saved', '{t} {k} tercatat': '{t} {k} recorded', 'Atur {n}': 'Settings: {n}', 'Pilih reksa dana dari daftar': 'Pick a fund from the list', 'Tersimpan': 'Saved',
  'Harga sekarang (% par)': 'Current price (% of par)', 'Lihat di aplikasi sekuritasmu. Seri benchmark terisi otomatis.': 'Check your broker app. Benchmark series fill in automatically.', 'Tautkan ke reksa dana di Pasardana': 'Link to a Pasardana fund', 'Ketik nama reksa dana': 'Type a fund name',
  'Jumlah {n}%': 'Total {n}%', ', harus 100%': ', must be 100%', 'Boleh dikosongkan.': 'Optional.', 'Target disimpan': 'Target saved', 'Simpan target': 'Save target',
  'Target nilai portofolio (Rp)': 'Target portfolio value (Rp)', 'Ingin tercapai pada (boleh kosong)': 'Reach it by (optional)', 'Porsi yang kamu inginkan per jenis aset.': 'The share you want for each asset type.',
  // impor
  'PDF Transaction History.': 'Transaction History PDF.', 'CSV Transaction History Report. Unggah ulang kapan saja, yang sudah ada dilewati. CSV sendiri:': 'Transaction History Report CSV. Re-upload any time; existing rows are skipped. Your own CSV:', 'contoh': 'sample',
  'Simpan juga yang mirip catatan manual': 'Also save rows similar to manual entries', 'File PDF atau CSV': 'PDF or CSV file', 'File tidak bisa dibaca': 'Could not read the file', 'Membaca file…': 'Reading file…', 'File terlalu besar (maksimal 2,5 MB).': 'File too large (max 2.5 MB).',
  'transaksi baru': 'new transactions', '{n} sudah ada': '{n} already saved', ', {n} diperbarui': ', {n} updated', ', {n} bermasalah': ', {n} with problems', 'Baris {n}: ': 'Row {n}: ', 'Simpan {n} transaksi': 'Save {n} transactions', '{n} transaksi diimpor. Mengambil harga…': '{n} transactions imported. Fetching prices…',
  // admin & logo
  'belum pernah': 'never', 'Aktif': 'Active', 'Belum verifikasi': 'Unverified', 'Nonaktif': 'Disabled', ' (kamu)': ' (you)', 'masuk terakhir {n}': 'last sign-in {n}', 'Lihat portofolio': 'View portfolio', 'Nonaktifkan': 'Disable', 'Aktifkan': 'Enable',
  'Email belum disetel. Link reset sudah disalin.': 'Email is not set up. The reset link was copied.', 'Logo sekarang': 'Current logo', 'Pratinjau logo': 'Logo preview', 'Gambar tidak bisa dibaca.': 'Could not read the image.', 'Gambar logo': 'Logo image', 'Paling bagus persegi dengan latar transparan.': 'Square with a transparent background works best.', 'Simpan logo': 'Save logo', 'Hapus logo': 'Remove logo',
  // pantau
  'Emas dunia': 'World gold', 'Perak': 'Silver', 'Paladium': 'Palladium', 'Tembaga': 'Copper', 'Emas Antam': 'Antam gold', 'Obligasi negara': 'Government bond', 'Sukuk negara': 'Government sukuk', 'SBN ritel': 'Retail government bond',
  'Cari saham, reksa dana, obligasi, emas': 'Search stocks, funds, bonds, gold', 'Hasil pencarian': 'Search results', 'Belum ada yang dipantau. Cari aset, lalu ketuk bintangnya.': 'Nothing on your watchlist yet. Search an asset and tap its star.',
  'Tidak ditemukan.': 'Not found.', 'Sumber tidak bisa dihubungi: {n}': 'Sources unavailable: {n}', 'Data diambil': 'Data fetched', 'Data diambil {n}': 'Data fetched {n}', 'Perbarui': 'Refresh', 'Memuat…': 'Loading…',
  'Tambah ke watchlist': 'Add to watchlist', 'Hapus dari watchlist': 'Remove from watchlist', 'Beli / catat pembelian': 'Buy / record purchase',
  'Harga beli kembali': 'Buyback price', 'Harga bursa (USD)': 'Exchange price (USD)', 'Kurs USD/IDR': 'USD/IDR rate', 'Tanggal harga': 'Price date',
  'Harga bursa dunia (futures), bukan harga toko.': 'World futures price, not a shop price.', 'Harga pengecer Aneka Logam; bisa beda dari harga resmi Logam Mulia.': 'Aneka Logam retail price; may differ from the official Logam Mulia price.',
  'Obligasi tidak punya riwayat harga publik, jadi tidak ada grafik.': 'Bonds have no public price history, so there is no chart.',
  // pesan server
  'Silakan masuk dulu.': 'Please sign in first.', 'Sesi berakhir. Silakan masuk lagi.': 'Session ended. Please sign in again.', 'Username atau password salah.': 'Wrong username or password.', 'Akun ini dinonaktifkan admin.': 'This account was disabled by the admin.',
  'Email belum diverifikasi. Cek kotak masuk (atau spam).': 'Email not verified. Check your inbox (or spam).', 'Email ini sudah terdaftar. Masuk, atau pakai "Lupa password".': 'This email is already registered. Sign in or use "Forgot password".', 'Email tidak valid.': 'Invalid email.', 'Isi nama kamu.': 'Enter your name.',
  'Username 3-30 karakter: huruf, angka, titik, strip.': 'Username: 3-30 characters (letters, numbers, dot, dash).', 'Username sudah dipakai.': 'Username is taken.', 'Password minimal 8 karakter, berisi huruf dan angka.': 'Password needs at least 8 characters with letters and numbers.', 'Password diganti. Silakan masuk.': 'Password changed. Please sign in.',
  'Kalau email itu terdaftar, link reset sudah dikirim.': 'If that email is registered, a reset link has been sent.', 'Link reset sudah dipakai atau kedaluwarsa. Minta link baru.': 'Reset link used or expired. Request a new one.', 'Link baru saja dikirim. Coba lagi semenit lagi.': 'A link was just sent. Try again in a minute.',
  'Tidak bisa menghubungi server. Cek koneksi internet.': 'Cannot reach the server. Check your internet connection.', 'Terjadi masalah di server. Coba lagi.': 'Server error. Please try again.', 'Khusus admin.': 'Admins only.',
  'Aset tidak ditemukan': 'Asset not found', 'Transaksi tidak ditemukan': 'Transaction not found', 'Harga manual hanya untuk obligasi FR': 'Manual prices are for FR bonds only', 'Harga dalam % par, mis. 98.5': 'Price as % of par, e.g. 98.5', 'Kupon tidak valid': 'Invalid coupon rate', 'Jatuh tempo tidak valid': 'Invalid maturity date',
  'Watchlist penuh (maksimal 30 aset).': 'Watchlist is full (30 assets max).', 'Simbol tidak ditemukan': 'Symbol not found', 'Aset tidak dikenal': 'Unknown asset', 'Grafik tidak tersedia': 'Chart not available', 'Logo diganti': 'Logo updated', 'Logo dihapus': 'Logo removed',
};

export function tr(teks, nilai) {
  let x = bahasa === 'en' ? EN[teks] ?? teks : teks;
  if (nilai) x = x.replace(/\{(\w+)\}/g, (m, k) => nilai[k] ?? m);
  return x;
}

// Teks tetap di index.html diganti sekali saat halaman dibuka.
export function terjemahkanHalaman(akar = document.body) {
  document.documentElement.lang = bahasa;
  if (bahasa !== 'en') return;
  const jalan = document.createTreeWalker(akar, NodeFilter.SHOW_TEXT);
  for (let n; (n = jalan.nextNode());) {
    const asli = n.nodeValue.trim();
    const kunci = asli.replace(/\s+/g, ' ');
    if (EN[kunci]) n.nodeValue = n.nodeValue.replace(asli, EN[kunci]);
  }
  for (const el of akar.querySelectorAll('[placeholder],[aria-label],[alt]')) {
    for (const a of ['placeholder', 'aria-label', 'alt']) if (EN[el.getAttribute(a)]) el.setAttribute(a, EN[el.getAttribute(a)]);
  }
}

export function gantiBahasa() {
  try { localStorage.setItem('inv_bahasa', bahasa === 'en' ? 'id' : 'en'); } catch { }
  location.reload();
}
