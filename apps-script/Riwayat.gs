// =============================================
// 📸 RIWAYAT — snapshot nilai portofolio
// =============================================

function snapshotPortfolio() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const riw = ss.getSheetByName(SH.riw);
    if (!riw) return;

    const s = ringkas_(readAssets_(ss).assets);
    if (s.total <= 0) return;

    const k = function (n) { return (s.byKlass[n] || { nilai: 0 }).nilai; };
    riw.appendRow([new Date(), s.total, s.modal, k('Saham'), k('ETF'), k('Reksa Dana'), k('Obligasi')]);
}

// [[epochMs, total, modal], ...]
function readHistory_(ss) {
    const riw = ss.getSheetByName(SH.riw);
    if (!riw || riw.getLastRow() < 2) return [];
    const out = [];
    riw.getRange(2, 1, riw.getLastRow() - 1, 3).getValues().forEach(function (r) {
        const t = parseInvestDate(r[0]).getTime(), total = num_(r[1]);
        if (!isNaN(t) && total > 0) out.push([t, total, num_(r[2])]);
    });
    return out.sort(function (a, b) { return a[0] - b[0]; });
}
