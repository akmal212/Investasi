// =============================================
// ✍️ TRANSAKSI — dipanggil dari web app (google.script.run)
// =============================================

function addTransaction(input) {
    const v = validasiTransaksi_(input);
    if (!v.ok) throw new Error(v.error);
    const t = v.value;

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
        const ss = SpreadsheetApp.getActiveSpreadsheet();
        const trx = ss.getSheetByName(SH.trx);
        if (!trx) throw new Error('Jalankan setupSheets() dulu');

        trx.appendRow([newId_(), t.tanggal, t.tipe, t.jenis, t.kode, t.nama, t.unit, t.nominal, t.catatan]);

        const extra = {};
        extra[t.kode] = { sumber: t.sumber, kupon: t.kupon, jatuhTempo: t.jatuhTempo };
        syncAssets_(extra);

        // aset sudah ada sebelumnya → lengkapi info sumber/kupon/jatuh tempo bila baru diisi
        const aset = ss.getSheetByName(SH.aset);
        const row = findAssetRow_(aset, t.kode);
        if (row > 0) {
            if (t.sumber && !aset.getRange(row, 11).getValue()) aset.getRange(row, 11).setValue(t.sumber);
            if (t.kupon !== '' && aset.getRange(row, 12).getValue() === '') aset.getRange(row, 12).setValue(t.kupon);
            if (t.jatuhTempo && !aset.getRange(row, 13).getValue()) aset.getRange(row, 13).setValue(t.jatuhTempo);
            if (t.nama && aset.getRange(row, 3).getValue() === t.kode) aset.getRange(row, 3).setValue(t.nama);
        }
        SpreadsheetApp.flush();
        return { ok: true };
    } finally {
        lock.releaseLock();
    }
}

function deleteTransaction(id) {
    id = String(id || '').trim();
    if (!id) throw new Error('ID kosong');

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
        const trx = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.trx);
        const last = trx.getLastRow();
        if (last < 2) throw new Error('Transaksi tidak ditemukan');
        const ids = trx.getRange(2, 1, last - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
            if (String(ids[i][0]).trim() === id) {
                trx.deleteRow(i + 2);
                SpreadsheetApp.flush();
                return { ok: true };
            }
        }
        throw new Error('Transaksi tidak ditemukan');
    } finally {
        lock.releaseLock();
    }
}

function findAssetRow_(aset, kode) {
    const last = aset.getLastRow();
    if (last < 2) return -1;
    const codes = aset.getRange(2, 2, last - 1, 1).getValues();
    for (let i = 0; i < codes.length; i++) if (String(codes[i][0]) === kode) return i + 2;
    return -1;
}
