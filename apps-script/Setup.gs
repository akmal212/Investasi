// =============================================
// 🏗️ SETUP — jalankan setupSheets() SEKALI (aman diulang)
// Tidak menghapus apa pun. Sheet lama hapus manual setelah backup.
// =============================================

const SH = { trx: 'Transaksi', aset: 'Aset', riw: 'Riwayat' };

const HDR_TRX = ['ID', 'Tanggal Beli', 'Tipe', 'Jenis', 'Kode / Nama', 'Nama Lengkap', 'Unit', 'Nominal (Rp)', 'Catatan'];
const HDR_ASET = ['Jenis', 'Kode / Nama', 'Nama Lengkap', 'Unit', 'Modal (Rp)', 'Harga Sekarang', 'Satuan Harga',
    'Nilai (Rp)', 'Untung/Rugi (Rp)', 'Untung/Rugi (%)', 'Sumber (URL Bareksa)', 'Kupon (%)', 'Jatuh Tempo',
    'Harga Diperbarui', 'Kurs USD/IDR'];
const HDR_RIW = ['Tanggal', 'Total (Rp)', 'Modal (Rp)', 'Saham', 'ETF', 'Reksa Dana', 'Obligasi'];

function setupSheets() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    const trx = getOrCreate_(ss, SH.trx, HDR_TRX);
    trx.getRange('B2:B').setNumberFormat('dd MMM yyyy');
    trx.getRange('G2:G').setNumberFormat('#,##0.######');
    trx.getRange('H2:H').setNumberFormat('#,##0');
    trx.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInList(['Beli', 'Jual'], true).setAllowInvalid(false).build());
    trx.getRange('D2:D').setDataValidation(SpreadsheetApp.newDataValidation()
        .requireValueInList(JENIS_LIST, true).setAllowInvalid(false).build());
    trx.setColumnWidths(1, 1, 110);

    const aset = getOrCreate_(ss, SH.aset, HDR_ASET);
    aset.getRange('D2:D').setNumberFormat('#,##0.######');
    aset.getRange('E2:F').setNumberFormat('#,##0.00');
    aset.getRange('H2:I').setNumberFormat('#,##0');
    aset.getRange('J2:J').setNumberFormat('0.00%');
    aset.getRange('M2:M').setNumberFormat('dd MMM yyyy');
    aset.getRange('O1').setValue(HDR_ASET[14]);
    aset.getRange('O2').setFormula(fx_('=IFERROR(GOOGLEFINANCE("CURRENCY:USDIDR")|16000)')).setNumberFormat('#,##0');

    getOrCreate_(ss, SH.riw, HDR_RIW).getRange('A2:A').setNumberFormat('dd MMM yyyy HH:mm');
    ss.getSheetByName(SH.riw).getRange('B2:G').setNumberFormat('#,##0');

    syncAssets_();

    // trigger harian: harga + snapshot
    ScriptApp.getProjectTriggers().forEach(function (t) {
        if (t.getHandlerFunction() === 'dailyJob') ScriptApp.deleteTrigger(t);
    });
    ScriptApp.newTrigger('dailyJob').timeBased().everyDays(1).atHour(9).inTimezone(TZ).create();

    Logger.log('✅ Setup selesai. Sheet: Transaksi, Aset, Riwayat. Trigger harian jam 09:00 aktif.');
}

function getOrCreate_(ss, name, headers) {
    let s = ss.getSheetByName(name);
    if (!s) s = ss.insertSheet(name);
    s.getRange(1, 1, 1, headers.length).setValues([headers])
        .setFontWeight('bold').setBackground('#15803d').setFontColor('#ffffff');
    s.setFrozenRows(1);
    return s;
}

// Pastikan setiap kode di Transaksi punya baris di Aset
function syncAssets_(extra) {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const trx = ss.getSheetByName(SH.trx), aset = ss.getSheetByName(SH.aset);
    if (!trx || !aset) return;

    const have = {};
    const last = aset.getLastRow();
    if (last > 1) aset.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) { have[String(r[1])] = true; });

    const need = [];
    const tl = trx.getLastRow();
    if (tl > 1) trx.getRange(2, 1, tl - 1, 6).getValues().forEach(function (r) {
        const jenis = String(r[3]).trim(), kode = String(r[4]).trim();
        if (!kode || JENIS_LIST.indexOf(jenis) < 0 || have[kode]) return;
        have[kode] = true;
        need.push({ jenis: jenis, kode: kode, nama: String(r[5] || '').trim() });
    });

    need.forEach(function (n) {
        const row = nextAssetRow_(aset);
        const e = extra && extra[n.kode] || {};
        aset.getRange(row, 1, 1, 3).setValues([[n.jenis, n.kode, n.nama || n.kode]]);
        writeAssetFormulas_(aset, row, n.jenis);
        if (e.sumber) aset.getRange(row, 11).setValue(e.sumber);
        if (e.kupon !== undefined && e.kupon !== '') aset.getRange(row, 12).setValue(e.kupon);
        if (e.jatuhTempo) aset.getRange(row, 13).setValue(e.jatuhTempo);
    });
}

// Pemisah argumen rumus mengikuti lokal spreadsheet:
// lokal yang memakai koma desimal (Indonesia, Jerman, dst.) memakai ";" — selain itu ",".
// Di kode, tulis pemisah sebagai "|" lalu bungkus dengan fx_().
function fx_(formula) {
    return formula.replace(/\|/g, argSep_());
}

function argSep_() {
    let loc = 'en-US';
    try { loc = String(SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetLocale() || 'en_US').replace('_', '-'); } catch (e) { }
    let dec = '.';
    try { dec = (1.5).toLocaleString(loc).replace(/\d/g, '').charAt(0) || '.'; } catch (e) {
        dec = /^(id|de|fr|es|it|pt|nl|tr|ru|pl|cs|da|nb|sv|fi)/i.test(loc) ? ',' : '.';
    }
    return dec === ',' ? ';' : ',';
}

// Baris kosong pertama di kolom B (O2 berisi kurs, jadi getLastRow() tidak bisa dipakai)
function nextAssetRow_(aset) {
    const last = Math.max(aset.getLastRow(), 2);
    const b = aset.getRange(2, 2, last - 1, 1).getValues();
    for (let i = 0; i < b.length; i++) if (!String(b[i][0]).trim()) return i + 2;
    return last + 1;
}

function writeAssetFormulas_(aset, r, jenis) {
    const T = "Transaksi!";
    const beli = function (col) { return 'SUMIFS(' + T + '$' + col + ':$' + col + '|' + T + '$E:$E|$B' + r + '|' + T + '$C:$C|"Beli")'; };
    const jual = function (col) { return 'SUMIFS(' + T + '$' + col + ':$' + col + '|' + T + '$E:$E|$B' + r + '|' + T + '$C:$C|"Jual")'; };

    aset.getRange(r, 4).setFormula(fx_('=' + beli('G') + '-' + jual('G')));
    aset.getRange(r, 5).setFormula(fx_('=IFERROR(' + beli('H') + '*D' + r + '/' + beli('G') + '|0)'));

    // harga sekarang
    let price = '', satuan = 'Rp';
    if (jenis === 'Saham US' || jenis === 'ETF') { price = '=IFERROR(GOOGLEFINANCE($B' + r + ')|0)'; satuan = 'USD'; }
    else if (jenis === 'Saham ID') { price = '=IFERROR(GOOGLEFINANCE("IDX:"&$B' + r + ')|0)'; }
    else if (jenis === 'SBN Ritel') { price = 100; satuan = '% par'; }
    else if (jenis === 'Obligasi FR') { satuan = '% par'; }          // isi manual / script
    if (price !== '') {
        const c = aset.getRange(r, 6);
        typeof price === 'number' ? c.setValue(price) : c.setFormula(fx_(price));
    }
    aset.getRange(r, 7).setValue(satuan);

    // nilai (Rp): jika harga belum ada → pakai modal
    let calc;
    if (jenis === 'Saham US' || jenis === 'ETF') calc = 'D' + r + '*F' + r + '*$O$2';
    else if (jenis === 'Obligasi FR' || jenis === 'SBN Ritel') calc = 'D' + r + '*F' + r + '/100';
    else calc = 'D' + r + '*F' + r;
    aset.getRange(r, 8).setFormula(fx_('=IF(N(F' + r + ')>0|' + calc + '|E' + r + ')'));
    aset.getRange(r, 9).setFormula('=H' + r + '-E' + r);
    aset.getRange(r, 10).setFormula(fx_('=IFERROR(I' + r + '/E' + r + '|0)'));
}

// Jalankan SEKALI kalau ada baris Aset yang rumusnya #ERROR! — menulis ulang semua rumus
function repairFormulas() {
    const aset = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SH.aset);
    aset.getRange('O2').setFormula(fx_('=IFERROR(GOOGLEFINANCE("CURRENCY:USDIDR")|16000)')).setNumberFormat('#,##0');
    const last = aset.getLastRow();
    if (last < 2) return;
    aset.getRange(2, 1, last - 1, 2).getValues().forEach(function (r, i) {
        if (String(r[1]).trim() && JENIS_LIST.indexOf(String(r[0]).trim()) >= 0) writeAssetFormulas_(aset, i + 2, String(r[0]).trim());
    });
    SpreadsheetApp.flush();
    Logger.log('✅ Rumus Aset ditulis ulang (pemisah "' + argSep_() + '")');
}

// Simple trigger: kalau kamu mengetik langsung di sheet Transaksi
function onEdit(e) {
    try {
        const sh = e.range.getSheet();
        if (sh.getName() !== SH.trx || e.range.getRow() < 2) return;
        const first = e.range.getRow(), n = e.range.getNumRows();
        const idCol = sh.getRange(first, 1, n, 1), ids = idCol.getValues();
        let changed = false;
        ids.forEach(function (r, i) {
            const kode = sh.getRange(first + i, 5).getValue();
            if (!r[0] && kode) { ids[i][0] = newId_(); changed = true; }
        });
        if (changed) idCol.setValues(ids);
        syncAssets_();
    } catch (err) { /* simple trigger: jangan ganggu pengetikan */ }
}

function newId_() {
    return 'T' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}
