import { rupiah, tglJam, tglPendek } from '@/lib/format';
import { totalTagihan, sisaTagihan, hariText, punyaRincian } from '@/lib/billing';

const rp = (n) => rupiah(n).replace(/\u00a0/g, ' ');


const CAP_WARNA = [28, 58, 150];

/** Teks melengkung di tepi cap. atas=true: huruf menghadap keluar (busur atas); false: busur bawah. */
function teksBusur(doc, txt, cx, cy, rad, atas, rot, fs) {
  if (!txt) return;
  doc.setFontSize(fs);
  const ws = [...txt].map((ch) => doc.getTextWidth(ch));
  const span = ws.reduce((a, b) => a + b, 0) / rad;
  let a = -span / 2;
  [...txt].forEach((ch, i) => {
    const th = a + ws[i] / 2 / rad; a += ws[i] / rad;
    let px, py, tx, ty, ang;
    if (atas) { const e = th + rot; px = cx + rad * Math.sin(e); py = cy - rad * Math.cos(e); tx = Math.cos(e); ty = Math.sin(e); ang = -e; }
    else { const e = th - rot; px = cx + rad * Math.sin(e); py = cy + rad * Math.cos(e); tx = Math.cos(e); ty = -Math.sin(e); ang = e; }
    doc.text(ch, px - (ws[i] / 2) * tx, py - (ws[i] / 2) * ty, { angle: (ang * 180) / Math.PI });
  });
}

/** Cap bulat otomatis: nama usaha di atas, telepon di bawah, kota di tengah. */
function capBulat(doc, cx, cy, biz, r = 14.5, rotDeg = -12) {
  const rot = (rotDeg * Math.PI) / 180;
  doc.setDrawColor(...CAP_WARNA); doc.setTextColor(...CAP_WARNA);
  doc.setLineWidth(0.7); doc.circle(cx, cy, r, 'S');
  doc.setLineWidth(0.25); doc.circle(cx, cy, r - 1.3, 'S'); doc.circle(cx, cy, r - 8.2, 'S');
  doc.setFont('helvetica', 'bold');
  const fit = (txt, rad) => { // kecilkan huruf bila teks terlalu panjang untuk busur
    let fs = 6.2; doc.setFontSize(fs);
    const span = doc.getTextWidth(txt) / rad;
    if (span > 5.3) fs = Math.max(4, fs * (5.3 / span));
    return fs;
  };
  const atas = String(biz.nama || 'RENTAL MOBIL').toUpperCase().slice(0, 40);
  const bawah = String(biz.telepon || biz.kota || '').toUpperCase().slice(0, 30);
  teksBusur(doc, atas, cx, cy, r - 4.6, true, rot, fit(atas, r - 4.6));
  teksBusur(doc, bawah, cx, cy, r - 4.0, false, rot, fit(bawah, r - 4.0));
  const tengah = String(biz.kota || 'RENTAL').toUpperCase().slice(0, 10);
  doc.setFontSize(tengah.length > 7 ? 6.5 : 8);
  doc.text(tengah, cx, cy + 1, { align: 'center' });
}

/** Gambar PNG/JPEG (cap/tanda tangan unggahan) dengan rasio asli, muat dalam kotak maxW x maxH. */
function gambarMuat(doc, src, w, h, cx, cy, maxW, maxH) {
  const k = Math.min(maxW / (w || 1), maxH / (h || 1));
  const iw = (w || 1) * k, ih = (h || 1) * k;
  doc.addImage(src, 'PNG', cx - iw / 2, cy - ih / 2, iw, ih);
}

/** Blok tanda tangan gaya klasik 2 kolom: Penyewa | Hormat kami (+ cap & tanda tangan). */
function blokTandaTangan(doc, { M, R, y, b, biz, t }) {
  const colw = 70, xl = M + 5, xr = R - colw - 5, ty = y + 44;
  const kota = biz.kota ? `${biz.kota}, ` : '';
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(50);
  t(`${kota}${tgl}`, R, y, { align: 'right' }); y += 6;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20);
  t('Penyewa,', xl + colw / 2, y, { align: 'center' });
  t('Hormat kami,', xr + colw / 2, y, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
  doc.splitTextToSize(biz.nama || 'Rental Mobil', colw).slice(0, 1).forEach((s) => t(s, xr + colw / 2, y + 4.2, { align: 'center' }));

  // Cap + tanda tangan pemilik (diberi transparansi agar garis di bawahnya tetap terlihat)
  const cx = xr + colw / 2 - 12, cy = ty - 15;
  let gs = null;
  try { gs = new doc.GState({ opacity: 0.85 }); doc.setGState(gs); } catch { /* tanpa transparansi */ }
  try {
    if (biz.cap) gambarMuat(doc, biz.cap, biz.cap_w, biz.cap_h, cx, cy, 32, 32);
    else if (biz.cap_otomatis !== false) capBulat(doc, cx, cy, biz);
  } catch { /* gambar cap rusak: abaikan */ }
  try { doc.setGState(new doc.GState({ opacity: 1 })); } catch { /* abaikan */ }
  try {
    if (biz.ttd) gambarMuat(doc, biz.ttd, biz.ttd_w, biz.ttd_h, xr + colw / 2 + 6, ty - 11, 38, 20);
  } catch { /* tanda tangan rusak: abaikan */ }

  // Kotak tempel materai Rp10.000 di kolom Penyewa bila total tagihan >= Rp5.000.000
  if (totalTagihan(b) >= 5000000) {
    const mx = xl + colw / 2 - 9, my = ty - 20;
    doc.setDrawColor(140); doc.setLineWidth(0.25);
    try { doc.setLineDashPattern([1.2, 1], 0); } catch { /* tanpa garis putus */ }
    doc.rect(mx, my, 18, 14, 'S');
    try { doc.setLineDashPattern([], 0); } catch { /* abaikan */ }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(130);
    t('MATERAI', mx + 9, my + 6, { align: 'center' }); t('Rp10.000', mx + 9, my + 9.5, { align: 'center' });
  }

  doc.setDrawColor(25); doc.setLineWidth(0.35);
  doc.line(xl, ty, xl + colw, ty); doc.line(xr, ty, xr + colw, ty);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20);
  t(b.customer_name || '', xl + colw / 2, ty + 5, { align: 'center' });
  t(biz.penandatangan || biz.nama || '', xr + colw / 2, ty + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
  t('Pelanggan', xl + colw / 2, ty + 9.5, { align: 'center' });
  t(biz.jabatan || 'Pemilik', xr + colw / 2, ty + 9.5, { align: 'center' });
  return ty + 12;
}

/** Buat PDF invoice/kwitansi (A4) di browser. Mengembalikan { blob, filename }. */
export async function buatInvoicePdf(b, jenis = 'booking', biz = {}) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 15, R = W - M;
  const sisa = sisaTagihan(b);
  const lunas = sisa === 0 && totalTagihan(b) > 0;
  let y = 15;
  const t = (s, x, yy, o) => doc.text(String(s), x, yy, o);
  const ensure = (h) => { if (y + h > 275) { doc.addPage(); y = 15; } };

  // ===== Kop usaha =====
  let x = M;
  if (biz.logo) {
    try {
      const h = 20, w = Math.min(40, h * ((biz.logo_w || 1) / (biz.logo_h || 1)));
      doc.addImage(biz.logo, 'JPEG', M, y, w, h);
      x = M + w + 5;
    } catch { /* logo rusak: abaikan */ }
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(14, 90, 82);
  t(biz.nama || 'Rental Mobil', x, y + 6);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(70);
  let ky = y + 11;
  [biz.alamat, [biz.telepon && `Telp/WA: ${biz.telepon}`, biz.email].filter(Boolean).join('   '), biz.izin]
    .filter(Boolean)
    .forEach((l) => doc.splitTextToSize(l, R - x).forEach((s) => { t(s, x, ky); ky += 4.2; }));
  y = Math.max(ky, y + 22) + 2;
  doc.setDrawColor(14, 90, 82); doc.setLineWidth(0.6); doc.line(M, y, R, y); y += 10;

  // ===== Judul =====
  const judul = { booking: 'INVOICE', pelunasan: lunas ? 'KWITANSI PELUNASAN' : 'INVOICE PELUNASAN', perpanjang: 'INVOICE PERPANJANGAN' }[jenis] || 'INVOICE';
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(20);
  t(judul, M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
  t(`No: ${b.booking_code}`, R, y - 6, { align: 'right' });
  t(`Tanggal cetak: ${tglPendek(new Date())}`, R, y - 1, { align: 'right' });
  y += 10;

  // ===== Data pesanan =====
  doc.setFontSize(10);
  const info = (l, v) => {
    if (!v) return;
    doc.setFont('helvetica', 'bold'); doc.setTextColor(20); t(l, M, y);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(50);
    doc.splitTextToSize(String(v), R - M - 35).forEach((s) => { t(s, M + 35, y); y += 5; });
  };
  info('Pelanggan', b.customer_name);
  info('No. WhatsApp', b.customer_phone);
  info('Unit', `${b.vehicle_model ? b.vehicle_model + ' - ' : ''}${b.vehicle_plate}`);
  info('Layanan', b.service_type === 'dengan_sopir' ? 'Dengan sopir' : 'Lepas kunci');
  info('Tujuan', b.destination);
  info('Mulai', tglJam(b.start_datetime));
  info('Selesai', tglJam(b.end_datetime));
  y += 4;

  // ===== Rincian biaya =====
  const header = (judulTabel, kanan) => {
    ensure(14);
    doc.setFillColor(237, 240, 238); doc.rect(M, y - 4.5, R - M, 7, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20);
    t(judulTabel, M + 2, y); if (kanan) t(kanan, R - 2, y, { align: 'right' });
    y += 8;
  };
  const row = (l, v, o = {}) => {
    ensure(7);
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(10);
    doc.setTextColor(...(o.color || [40, 40, 40]));
    doc.splitTextToSize(String(l), 110).forEach((s, i) => { t(s, M + 2, y); if (i === 0) t(v, R - 2, y, { align: 'right' }); y += 5.5; });
  };

  header('Rincian biaya', 'Jumlah');
  if (punyaRincian(b)) {
    row('Tarif harian', rp(b.daily_rate));
    row('Hari pemakaian', hariText(b.usage_days));
    if (b.driver_total > 0) row('Biaya sopir', rp(b.driver_total));
    row('Total biaya', rp(b.total_price), { bold: true });
  } else row('Biaya sewa', rp(b.total_price));
  if (b.overtime_fee) row('Denda overtime', rp(b.overtime_fee));
  (b.extra_fees || []).forEach((e) => row(e.label, rp(e.amount)));
  doc.setDrawColor(190); doc.setLineWidth(0.2); doc.line(M, y - 3, R, y - 3);
  row('Total tagihan', rp(totalTagihan(b)), { bold: true });
  row('Sudah dibayar', `- ${rp(b.dp_paid)}`);
  row('Sisa tagihan', rp(sisa), { bold: true, color: sisa ? [201, 58, 43] : [14, 90, 82] });
  y += 3;

  if (lunas) {
    ensure(20);
    doc.setDrawColor(14, 90, 82); doc.setLineWidth(1); doc.roundedRect(R - 42, y, 42, 13, 2, 2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(14, 90, 82);
    t('LUNAS', R - 21, y + 9, { align: 'center' });
    y += 20;
  }

  // ===== Riwayat pembayaran =====
  if ((b.payments || []).length) {
    header('Riwayat pembayaran', 'Nominal');
    b.payments.forEach((p) => row(`${tglPendek(p.at)} - ${p.method || ''}${p.note ? ` (${p.note})` : ''}`, rp(p.amount)));
    y += 3;
  }
  if (b.deposit_amount) {
    row(`Deposit ${rp(b.deposit_amount)}`, b.deposit_returned ? 'sudah dikembalikan' : 'ditahan, dikembalikan saat unit kembali');
    y += 2;
  }

  // ===== Rekening & catatan =====
  const blok = (judulBlok, isi) => {
    if (!isi) return;
    ensure(20);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20); t(judulBlok, M, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60);
    doc.splitTextToSize(isi, R - M).forEach((s) => { ensure(5); t(s, M, y); y += 4.5; });
    y += 3;
  };
  if (sisa > 0) blok('Pembayaran ke', biz.rekening);
  blok('Catatan', biz.catatan);

  // ===== Tanda tangan & cap =====
  ensure(62); y += 4;
  y = blokTandaTangan(doc, { M, R, y, b, biz, t });

  doc.setFontSize(8); doc.setTextColor(140);
  t('Dokumen ini dibuat otomatis oleh sistem.', W / 2, 290, { align: 'center' });

  const awal = judul.startsWith('KWITANSI') ? 'Kwitansi' : 'Invoice';
  return { blob: doc.output('blob'), filename: `${awal}-${b.booking_code}.pdf` };
}
