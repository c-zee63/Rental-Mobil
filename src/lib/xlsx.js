import { toDate } from '@/lib/format';

// ExcelJS dimuat saat dibutuhkan saja (file besar), supaya halaman lain tetap ringan.
const loadExcel = async () => (await import('exceljs')).default || (await import('exceljs'));

const WARNA = { petrol: 'FF0E5A52', soft: 'FFD9EBE7', zebra: 'FFF6F8F7', garis: 'FFD5DCD8', teks: 'FF16231F' };
const GARIS = { style: 'thin', color: { argb: WARNA.garis } };
const BORDER = { top: GARIS, left: GARIS, bottom: GARIS, right: GARIS };

export const FMT = { rupiah: '#,##0', tanggal: 'dd/mm/yyyy', waktu: 'dd/mm/yyyy hh:mm', angka: '#,##0' };
export const tgl = (v) => toDate(v) || null;

/**
 * Tambah sheet bergaya profesional.
 * cols: [{ h: 'Judul kolom', f: (row) => nilai, w: lebar, t: 'rupiah'|'tanggal'|'waktu'|'angka'|'teks'|'tengah', total: true }]
 */
export function tambahSheet(wb, nama, judul, subjudul, rows, cols) {
  const ws = wb.addWorksheet(nama, { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
  const n = cols.length;
  ws.mergeCells(1, 1, 1, n); ws.mergeCells(2, 1, 2, n);
  Object.assign(ws.getCell(1, 1), { value: judul });
  ws.getCell(1, 1).font = { name: 'Calibri', size: 16, bold: true, color: { argb: WARNA.petrol } };
  ws.getCell(2, 1).value = subjudul;
  ws.getCell(2, 1).font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF5B6B66' } };
  ws.getRow(1).height = 26;

  const head = ws.getRow(4);
  cols.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.h;
    cell.font = { name: 'Calibri', bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA.petrol } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = BORDER;
    ws.getColumn(i + 1).width = c.w || 16;
  });
  head.height = 30;

  rows.forEach((r, ri) => {
    const row = ws.getRow(5 + ri);
    cols.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      let v = c.f(r, ri);
      if (v === undefined || v === null || v === '') v = null;
      cell.value = v;
      cell.font = { name: 'Calibri', size: 11, color: { argb: WARNA.teks } };
      cell.border = BORDER;
      cell.alignment = { vertical: 'middle', horizontal: c.t === 'tengah' || c.t === 'tanggal' || c.t === 'waktu' ? 'center' : ['rupiah', 'angka'].includes(c.t) ? 'right' : 'left', wrapText: c.t === 'teks' };
      if (FMT[c.t]) cell.numFmt = FMT[c.t];
      if (ri % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA.zebra } };
    });
  });

  const akhir = 4 + rows.length;
  if (rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: akhir, column: n } };

  // Baris total (SUBTOTAL ikut menyesuaikan saat data difilter di Excel)
  if (rows.length && cols.some((c) => c.total)) {
    const tr = ws.getRow(akhir + 1);
    cols.forEach((c, i) => {
      const cell = tr.getCell(i + 1);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA.soft } };
      cell.font = { name: 'Calibri', bold: true, color: { argb: WARNA.petrol } };
      cell.border = { ...BORDER, top: { style: 'medium', color: { argb: WARNA.petrol } } };
      if (i === 0) cell.value = 'TOTAL';
      if (c.total) {
        const L = ws.getColumn(i + 1).letter;
        cell.value = { formula: `SUBTOTAL(109,${L}5:${L}${akhir})`, result: rows.reduce((t, r, k) => t + (Number(c.f(r, k)) || 0), 0) };
        cell.numFmt = FMT[c.t] || FMT.angka;
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, printTitlesRow: '4:4' };
  ws.headerFooter = { oddFooter: '&LRental Mobil&RHalaman &P dari &N' };
  return ws;
}

export async function buatWorkbook() {
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Rental Mobil';
  wb.created = new Date();
  return wb;
}

export async function unduhWorkbook(wb, nama) {
  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function bacaWorkbook(file) {
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  return wb;
}

// ---- Serialisasi data Firestore (Timestamp <-> JSON) untuk sheet cadangan tersembunyi ----
export const SHEET_DATA = '_data_pulih';
const CHUNK = 30000; // batas sel Excel 32.767 karakter

export function keJson(v) {
  if (v?.toDate && typeof v.seconds === 'number') return { __ts: v.toDate().getTime() };
  if (Array.isArray(v)) return v.map(keJson);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keJson(x)]));
  return v;
}
export function dariJson(v, Timestamp) {
  if (v && typeof v === 'object' && !Array.isArray(v) && '__ts' in v) return Timestamp.fromMillis(v.__ts);
  if (Array.isArray(v)) return v.map((x) => dariJson(x, Timestamp));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dariJson(x, Timestamp)]));
  return v;
}

// Tulis semua koleksi ke sheet tersembunyi: kolom A = koleksi, B = nomor potongan, C = isi JSON
export function tulisDataPulih(wb, semua) {
  const ws = wb.addWorksheet(SHEET_DATA, { state: 'veryHidden' });
  ws.addRow(['koleksi', 'bagian', 'json']);
  for (const [nama, docs] of Object.entries(semua)) {
    const s = JSON.stringify(docs.map(keJson));
    for (let i = 0, k = 0; i < s.length || k === 0; i += CHUNK, k++) ws.addRow([nama, k, s.slice(i, i + CHUNK)]);
  }
}

export function bacaDataPulih(wb) {
  const ws = wb.getWorksheet(SHEET_DATA);
  if (!ws) return null;
  const teks = {};
  ws.eachRow((row, i) => {
    if (i === 1) return;
    const [nama, bagian, isi] = [row.getCell(1).value, Number(row.getCell(2).value), row.getCell(3).value];
    (teks[nama] ||= [])[bagian] = String(isi ?? '');
  });
  return Object.fromEntries(Object.entries(teks).map(([k, v]) => [k, JSON.parse(v.join(''))]));
}
