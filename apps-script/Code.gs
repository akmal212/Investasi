// =============================================
// 🔧 HELPER UMUM
// =============================================

const TZ = 'Asia/Jakarta';

// Angka dari sel: angka asli, atau teks "Rp5.392.839" / "0,00302%" dsb.
function num_(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v === '' || v === null || v === undefined) return 0;
    return parseRupiah(v);
}

// Parse "Rp5.392.839" atau "-Rp163" → angka
function parseRupiah(text) {
    if (!text && text !== 0) return 0;
    if (typeof text === 'number') return text;
    let str = String(text);
    const negative = str.indexOf('-') !== -1;
    str = str.replace(/Rp/gi, '').replace(/-/g, '').replace(/\s/g, '').trim();

    if (str.indexOf(',') !== -1 && str.indexOf('.') !== -1) {
        if (str.lastIndexOf('.') > str.lastIndexOf(',')) str = str.replace(/,/g, '');
        else str = str.replace(/\./g, '').replace(',', '.');
    } else if (str.indexOf('.') !== -1) {
        const dotCount = (str.match(/\./g) || []).length;
        if (dotCount > 1 || str.split('.').pop().length === 3) str = str.replace(/\./g, '');
    } else if (str.indexOf(',') !== -1) {
        str = str.replace(',', '.');
    }
    const result = Number(str) || 0;
    return negative ? -result : result;
}

// "19/05/2026 14:00:26" atau Date → Date
function parseInvestDate(text) {
    if (text instanceof Date) return text;
    const str = String(text).trim();
    if (str.indexOf('/') !== -1) {
        const parts = str.split(' ');
        const d = parts[0].split('/');
        const t = (parts[1] || '00:00:00').split(':');
        return new Date(Number(d[2]), Number(d[1]) - 1, Number(d[0]),
            Number(t[0]) || 0, Number(t[1]) || 0, Number(t[2]) || 0);
    }
    return new Date(text);
}

function fmtDate_(d, pattern) {
    return d instanceof Date && !isNaN(d.getTime()) ? Utilities.formatDate(d, TZ, pattern || 'yyyy-MM-dd') : '';
}

// Ambil NAB dari halaman Bareksa. Format: <span class="fS40">1.472,74</span>
function scrapeNABFromBareksa(url) {
    const response = UrlFetchApp.fetch(url, {
        muteHttpExceptions: true,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36' },
    });
    if (response.getResponseCode() !== 200) throw new Error('HTTP ' + response.getResponseCode());

    const match = response.getContentText().match(/<span class="fS40">([\d.,]+)<\/span>/);
    if (!match) throw new Error('NAB tidak ditemukan');
    return Number(match[1].replace(/\./g, '').replace(',', '.'));
}
