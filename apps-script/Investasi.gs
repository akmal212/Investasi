// =============================================
// 🌐 WEB APP — doGet + data untuk dashboard
// =============================================

function doGet() {
    return HtmlService.createHtmlOutputFromFile('index')
        .setTitle('Investasi')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getDashboardData() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss.getSheetByName(SH.aset)) throw new Error('Sheet belum disiapkan. Jalankan setupSheets() dulu.');
    const a = readAssets_(ss);
    return {
        generatedAt: Date.now(),
        kurs: a.kurs,
        assets: a.assets,
        transactions: readTransactions_(ss),
        history: readHistory_(ss),
    };
}

// Baca sheet Aset → hanya yang unitnya > 0
function readAssets_(ss) {
    const aset = ss.getSheetByName(SH.aset);
    if (!aset || aset.getLastRow() < 2) return { kurs: 0, assets: [] };

    const kurs = num_(aset.getRange('O2').getValue());
    const rows = aset.getRange(2, 1, aset.getLastRow() - 1, 14).getValues();
    const assets = [];

    rows.forEach(function (r) {
        const unit = num_(r[3]);
        if (!r[1] || unit <= 0) return;
        const jenis = String(r[0]), modal = num_(r[4]), harga = num_(r[5]);
        const nilai = num_(r[7]);
        const kupon = r[11] === '' ? null : num_(r[11]);
        const isBond = jenis === 'Obligasi FR' || jenis === 'SBN Ritel';
        assets.push({
            jenis: jenis,
            klass: klassOf_(jenis),
            kode: String(r[1]),
            nama: String(r[2] || r[1]),
            unit: unit,
            modal: modal,
            harga: harga,
            satuan: String(r[6]),
            nilai: nilai,
            pl: nilai - modal,
            plPct: modal > 0 ? (nilai - modal) / modal : 0,
            noPrice: !(harga > 0),
            kupon: kupon,
            kuponBulan: isBond && kupon !== null ? kuponPerBulan_(unit, kupon) : null,
            jatuhTempo: fmtDate_(r[12]),
            diperbarui: r[13] instanceof Date ? r[13].getTime() : 0,
        });
    });
    return { kurs: kurs, assets: assets };
}

function readTransactions_(ss) {
    const trx = ss.getSheetByName(SH.trx);
    if (!trx || trx.getLastRow() < 2) return [];
    const out = [];
    trx.getRange(2, 1, trx.getLastRow() - 1, 9).getValues().forEach(function (r) {
        if (!r[0] || !r[4]) return;
        out.push({
            id: String(r[0]),
            tanggal: fmtDate_(r[1]),
            tipe: String(r[2]),
            jenis: String(r[3]),
            kode: String(r[4]),
            unit: num_(r[6]),
            nominal: num_(r[7]),
            catatan: String(r[8] || ''),
        });
    });
    return out.sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0; }).slice(0, 300);
}
