// Total tagihan = sewa + denda overtime + biaya tambahan (kerusakan, BBM kurang, dll)
export const sumExtras = (items = []) => items.reduce((t, i) => t + (Number(i.amount) || 0), 0);
export const totalTagihan = (b) => (b.total_price || 0) + (b.overtime_fee || 0) + (b.extra_total || 0);
// dp_paid = total uang yang sudah diterima (DP + pelunasan); rinciannya ada di array `payments`
export const sisaTagihan = (b) => Math.max(0, totalTagihan(b) - (b.dp_paid || 0));
export const sudahLunas = (b) => totalTagihan(b) > 0 && sisaTagihan(b) === 0;
// Rincian sewa: tarif harian x hari pemakaian (+ sopir) = total biaya. Pesanan lama (tanpa daily_rate) tidak punya rincian ini.
export const hariText = (n) => `${String(Math.round((Number(n) || 0) * 100) / 100).replace('.', ',')} hari`;
export const punyaRincian = (b) => Number(b?.daily_rate) > 0 && Number(b?.usage_days) > 0;
