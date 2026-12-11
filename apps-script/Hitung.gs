// =============================================
// 🧮 LOGIKA MURNI (tanpa API Apps Script, jadi bisa dites di node)
// =============================================

const JENIS_LIST = ['Saham ID', 'Saham US', 'ETF', 'Reksa Dana', 'Obligasi FR', 'SBN Ritel'];

// Kelompok untuk tab dashboard
function klassOf_(jenis) {
    switch (jenis) {
        case 'Saham ID':
        case 'Saham US': return 'Saham';
        case 'ETF': return 'ETF';
        case 'Reksa Dana': return 'Reksa Dana';
        case 'Obligasi FR':
        case 'SBN Ritel': return 'Obligasi';
        default: return 'Lainnya';
    }
}

// Rumus nilai (Rp) per jenis. price = harga native (USD / Rp / % par)
function nilaiRupiah_(jenis, unit, price, kurs, modal) {
    if (!(price > 0)) return modal;                       // harga belum ada → pakai modal
    if (jenis === 'Saham US' || jenis === 'ETF') return unit * price * kurs;
    if (jenis === 'Obligasi FR' || jenis === 'SBN Ritel') return unit * price / 100;
    return unit * price;                                  // Saham ID, Reksa Dana
}

// Estimasi kupon per bulan (belum dipotong pajak 10%)
function kuponPerBulan_(unit, kuponPct) {
    return unit * (kuponPct / 100) / 12;
}

function ringkas_(assets) {
    const out = { total: 0, modal: 0, pl: 0, plPct: 0, byKlass: {} };
    assets.forEach(function (a) {
        out.total += a.nilai;
        out.modal += a.modal;
        const k = a.klass;
        if (!out.byKlass[k]) out.byKlass[k] = { nilai: 0, modal: 0 };
        out.byKlass[k].nilai += a.nilai;
        out.byKlass[k].modal += a.modal;
    });
    out.pl = out.total - out.modal;
    out.plPct = out.modal > 0 ? out.pl / out.modal : 0;
    return out;
}

// Normalisasi & validasi input transaksi dari form. Mengembalikan {ok, error, value}
function validasiTransaksi_(inp) {
    const e = function (m) { return { ok: false, error: m }; };
    inp = inp || {};
    const tipe = inp.tipe === 'Jual' ? 'Jual' : 'Beli';
    const jenis = String(inp.jenis || '');
    if (JENIS_LIST.indexOf(jenis) < 0) return e('Jenis tidak valid');

    const kode = String(inp.kode || '').trim().replace(/\s+/g, ' ');
    if (!kode || kode.length > 80) return e('Kode/nama wajib diisi');
    const kodeKey = jenis === 'Reksa Dana' ? kode : kode.toUpperCase();

    const unit = Number(inp.unit);
    if (!(unit > 0)) return e('Unit harus lebih dari 0');
    const nominal = Number(inp.nominal);
    if (!(nominal > 0)) return e('Nominal harus lebih dari 0');

    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(inp.tanggal || ''));
    if (!m) return e('Tanggal tidak valid');
    const tanggal = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
    if (isNaN(tanggal.getTime())) return e('Tanggal tidak valid');

    const sumber = String(inp.sumber || '').trim();
    if (sumber && !/^https:\/\/(www\.)?bareksa\.com\//.test(sumber)) return e('URL harus dari bareksa.com');

    const isBond = jenis === 'Obligasi FR' || jenis === 'SBN Ritel';
    let kupon = '';
    if (isBond && inp.kupon !== '' && inp.kupon != null) {
        kupon = Number(inp.kupon);
        if (!(kupon >= 0 && kupon < 100)) return e('Kupon tidak valid');
    }
    let jatuhTempo = '';
    if (isBond && inp.jatuhTempo) {
        const j = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(inp.jatuhTempo));
        if (!j) return e('Jatuh tempo tidak valid');
        jatuhTempo = new Date(Number(j[1]), Number(j[2]) - 1, Number(j[3]), 12, 0, 0);
    }

    return {
        ok: true,
        value: {
            tipe: tipe, jenis: jenis, kode: kodeKey,
            nama: String(inp.nama || '').trim().slice(0, 120),
            unit: unit, nominal: nominal, tanggal: tanggal,
            catatan: String(inp.catatan || '').trim().slice(0, 200),
            sumber: sumber, kupon: kupon, jatuhTempo: jatuhTempo,
        },
    };
}
