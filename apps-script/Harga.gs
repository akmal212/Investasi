// =============================================
// 💹 HARGA
//   Saham/ETF  → GOOGLEFINANCE (formula di sheet Aset)
//   SBN Ritel  → par 100% (sudah di sheet)
//   Reksa Dana → NAB Bareksa (script ini)
//   Obligasi FR→ fetchHargaFR_() — belum ada sumber stabil, isi manual kolom F
// =============================================

function refreshPrices() {
    const aset = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.aset);
    const res = { updated: 0, failed: [] };
    if (!aset || aset.getLastRow() < 2) return res;

    const rows = aset.getRange(2, 1, aset.getLastRow() - 1, 11).getValues();
    const stamp = new Date();

    rows.forEach(function (r, i) {
        const jenis = String(r[0]), kode = String(r[1]), row = i + 2;
        if (jenis !== 'Reksa Dana' && jenis !== 'Obligasi FR') return;
        if (num_(r[3]) <= 0) return;                                  // tidak dipegang

        try {
            let price = null;
            if (jenis === 'Reksa Dana') {
                const url = String(r[10]).trim();
                if (!/^https:\/\/(www\.)?bareksa\.com\//.test(url)) throw new Error('URL Bareksa belum diisi');
                price = scrapeNABFromBareksa(url);
            } else {
                price = fetchHargaFR_(kode);                          // null = pakai nilai manual
            }
            if (price !== null && price > 0) {
                aset.getRange(row, 6).setValue(price);
                aset.getRange(row, 14).setValue(stamp);
                res.updated++;
            }
        } catch (err) {
            res.failed.push(kode + ': ' + err.message);
        }
    });

    aset.getRange('N2:N').setNumberFormat('dd MMM yyyy HH:mm');
    SpreadsheetApp.flush();
    return res;
}

// Titik sambung untuk sumber harga FR online. Kembalikan harga (% par) atau null.
function fetchHargaFR_(kode) {
    return null;
}

function dailyJob() {
    refreshPrices();
    snapshotPortfolio();
}
