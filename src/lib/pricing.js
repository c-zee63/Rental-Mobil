// ===== Aturan tarif =====
// Tarif harian TIDAK lagi diambil dari data unit; diisi bebas per pesanan.
// Total biaya = tarif harian x hari pemakaian (+ biaya sopir bila ada).
export const DURASI = {
  '12h': { label: '12 jam', hours: 12 },
  '24h': { label: '24 jam (harian)', hours: 24 },
  '7d': { label: 'Mingguan', hours: 168 },
};
export const GRACE_MENIT = 60;       // toleransi keterlambatan
export const DENDA_PER_JAM = 0.1;    // denda overtime = 10% tarif harian per jam (maks 1x tarif harian / 24 jam)

const bulat = (n) => Math.round(n / 1000) * 1000;

/** Hari pemakaian dari durasi (12 jam = 0,5 hari; mingguan = 7 hari). */
export const hariPakai = (durasi = '24h', qty = 1) => {
  const q = Math.max(1, Math.floor(qty) || 1);
  return ((DURASI[durasi] || DURASI['24h']).hours * q) / 24;
};

/**
 * Hitung biaya satu pesanan.
 * mode 'tarif': total = tarif x hari + sopir.
 * mode 'total': tarif = (total - sopir) / hari  (total yang diketik user dipertahankan).
 */
export function hitungBiaya({ tarif = 0, total = 0, mode = 'tarif', durasi = '24h', qty = 1, layanan = 'lepas_kunci', driverFee = 0, dp = 0 }) {
  const q = Math.max(1, Math.floor(qty) || 1);
  const hours = (DURASI[durasi] || DURASI['24h']).hours * q;
  const hari = hours / 24;
  const sopir = layanan === 'dengan_sopir' ? driverFee * Math.max(1, Math.ceil(hours / 24)) : 0;
  let rate, tot;
  if (mode === 'total') {
    tot = Math.max(0, Number(total) || 0);
    rate = Math.round(Math.max(0, tot - sopir) / hari);
  } else {
    rate = Math.max(0, Number(tarif) || 0);
    tot = Math.round(rate * hari) + sopir;
  }
  return { hours, hari, rate, sopir, sewa: tot - sopir, total: tot, sisa: Math.max(0, tot - dp) };
}

export function hitungOvertime({ end, returnedAt = new Date(), rate = 0 }) {
  const telat = (returnedAt - end) / 36e5 - GRACE_MENIT / 60;
  if (telat <= 0) return { jam: 0, denda: 0 };
  const jam = Math.ceil(telat);
  const denda = bulat(Math.min(jam * rate * DENDA_PER_JAM, Math.ceil(jam / 24) * rate));
  return { jam, denda };
}

/** Biaya & tambahan hari untuk perpanjangan, memakai tarif harian pesanan. */
export function hargaPerpanjang(rate, hours) {
  if (hours <= 0) return 0;
  return hours <= 12 ? Math.round(rate * 0.5) : Math.ceil(hours / 24) * rate;
}
export const hariPerpanjang = (hours) => (hours <= 0 ? 0 : hours <= 12 ? 0.5 : Math.ceil(hours / 24));

/** Tarif harian sebuah pesanan; pesanan lama (belum punya daily_rate) memakai tarif unit. */
export const tarifPesanan = (b, veh) => Number(b?.daily_rate) || Number(veh?.daily_rate) || 0;
