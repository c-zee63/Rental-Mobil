'use client';
import { useRef, useState } from 'react';
import { collection, doc, getDocs, Timestamp, writeBatch } from 'firebase/firestore';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { db } from '@/lib/firebase';
import { bacaDataPulih, bacaWorkbook, buatWorkbook, dariJson, tambahSheet, tgl, tulisDataPulih, unduhWorkbook } from '@/lib/xlsx';
import { toISODate } from '@/lib/format';
import { sisaTagihan, totalTagihan } from '@/lib/billing';
import { useBusiness } from '@/context/BusinessContext';
import { Alert, Section } from '@/components/ui';

const KOLEKSI = ['vehicles', 'customers', 'bookings', 'handovers', 'expenses'];
const NAMA_KOLEKSI = { vehicles: 'Unit', customers: 'Pelanggan', bookings: 'Pesanan', handovers: 'Serah terima', expenses: 'Biaya' };
const STATUS_PESANAN = { booked: 'Booked', on_rent: 'On-Rent', completed: 'Selesai', cancelled: 'Batal' };
const STATUS_UNIT = { available: 'Tersedia', on_rent: 'Disewa', maintenance: 'Perawatan' };
const KATEGORI = { servis: 'Servis', oli: 'Ganti oli', cuci: 'Cuci', pajak: 'Pajak', lainnya: 'Lainnya' };
const DURASI = { hour: 'Jam', jam: 'Jam', day: 'Hari', hari: 'Hari', week: 'Minggu', minggu: 'Minggu', month: 'Bulan', bulan: 'Bulan' };
const LAYANAN = (s) => (s === 'dengan_sopir' ? 'Dengan sopir' : 'Lepas kunci');

const ambil = async (nama) => (await getDocs(collection(db, nama))).docs.map((d) => ({ id: d.id, ...d.data() }));

// ---- Definisi kolom tiap tabel ----
const kolomPesanan = [
  { h: 'No', f: (_, i) => i + 1, w: 6, t: 'tengah' },
  { h: 'Kode Pesanan', f: (b) => b.booking_code, w: 18 },
  { h: 'Tanggal Mulai', f: (b) => tgl(b.start_datetime), w: 18, t: 'waktu' },
  { h: 'Tanggal Selesai', f: (b) => tgl(b.end_datetime), w: 18, t: 'waktu' },
  { h: 'Pelanggan', f: (b) => b.customer_name, w: 26 },
  { h: 'NIK', f: (b) => (b.customer_nik ? String(b.customer_nik) : ''), w: 20 },
  { h: 'No. WhatsApp', f: (b) => (b.customer_phone ? String(b.customer_phone) : ''), w: 16 },
  { h: 'Plat Nomor', f: (b) => b.vehicle_plate, w: 13, t: 'tengah' },
  { h: 'Unit', f: (b) => b.vehicle_model, w: 20 },
  { h: 'Layanan', f: (b) => LAYANAN(b.service_type), w: 14, t: 'tengah' },
  { h: 'Durasi', f: (b) => (b.duration_qty ? `${b.duration_qty} ${DURASI[b.duration_type] || b.duration_type || ''}`.trim() : ''), w: 12, t: 'tengah' },
  { h: 'Status', f: (b) => STATUS_PESANAN[b.status] || b.status, w: 12, t: 'tengah' },
  { h: 'Biaya Sewa (Rp)', f: (b) => b.total_price || 0, w: 17, t: 'rupiah', total: true },
  { h: 'Denda (Rp)', f: (b) => b.overtime_fee || 0, w: 15, t: 'rupiah', total: true },
  { h: 'Biaya Tambahan (Rp)', f: (b) => b.extra_total || 0, w: 19, t: 'rupiah', total: true },
  { h: 'Total Tagihan (Rp)', f: totalTagihan, w: 19, t: 'rupiah', total: true },
  { h: 'Sudah Dibayar (Rp)', f: (b) => b.dp_paid || 0, w: 19, t: 'rupiah', total: true },
  { h: 'Sisa Tagihan (Rp)', f: (b) => (b.status === 'cancelled' ? 0 : sisaTagihan(b)), w: 18, t: 'rupiah', total: true },
  { h: 'Deposit (Rp)', f: (b) => b.deposit_amount || 0, w: 15, t: 'rupiah', total: true },
  { h: 'Deposit Kembali', f: (b) => (b.deposit_amount ? (b.deposit_returned ? 'Sudah' : 'Belum') : '-'), w: 15, t: 'tengah' },
];
const kolomBayar = [
  { h: 'No', f: (_, i) => i + 1, w: 6, t: 'tengah' },
  { h: 'Tanggal', f: (x) => tgl(x.p.at), w: 18, t: 'waktu' },
  { h: 'Kode Pesanan', f: (x) => x.b.booking_code, w: 18 },
  { h: 'Pelanggan', f: (x) => x.b.customer_name, w: 26 },
  { h: 'Keterangan', f: (x) => x.p.note, w: 18 },
  { h: 'Metode', f: (x) => x.p.method, w: 14, t: 'tengah' },
  { h: 'Nominal (Rp)', f: (x) => Number(x.p.amount) || 0, w: 18, t: 'rupiah', total: true },
];
const kolomPelanggan = [
  { h: 'No', f: (_, i) => i + 1, w: 6, t: 'tengah' },
  { h: 'NIK', f: (c) => String(c.id), w: 22 },
  { h: 'Nama Lengkap', f: (c) => c.full_name, w: 28 },
  { h: 'No. WhatsApp', f: (c) => (c.phone_whatsapp ? String(c.phone_whatsapp) : ''), w: 18 },
  { h: 'Blacklist', f: (c) => (c.is_blacklisted ? 'Ya' : 'Tidak'), w: 12, t: 'tengah' },
  { h: 'Alasan Blacklist', f: (c) => c.blacklist_reason, w: 36, t: 'teks' },
];
const kolomUnit = [
  { h: 'No', f: (_, i) => i + 1, w: 6, t: 'tengah' },
  { h: 'Plat Nomor', f: (v) => v.plate_number, w: 14, t: 'tengah' },
  { h: 'Merek / Model', f: (v) => v.brand_model, w: 26 },
  { h: 'Tarif Harian (Rp)', f: (v) => v.daily_rate || 0, w: 18, t: 'rupiah' },
  { h: 'Status', f: (v) => STATUS_UNIT[v.status] || v.status, w: 13, t: 'tengah' },
  { h: 'Odometer (km)', f: (v) => v.current_odometer ?? 0, w: 16, t: 'angka' },
  { h: 'Ganti Oli di (km)', f: (v) => v.next_service_odometer, w: 17, t: 'angka' },
  { h: 'Jatuh Tempo Pajak', f: (v) => tgl(v.tax_due_date), w: 18, t: 'tanggal' },
];
const kolomBiaya = (plat) => [
  { h: 'No', f: (_, i) => i + 1, w: 6, t: 'tengah' },
  { h: 'Tanggal', f: (x) => tgl(x.expense_date), w: 14, t: 'tanggal' },
  { h: 'Plat Nomor', f: (x) => plat[x.vehicle_id] || '', w: 14, t: 'tengah' },
  { h: 'Kategori', f: (x) => KATEGORI[x.category] || x.category, w: 14, t: 'tengah' },
  { h: 'Keterangan', f: (x) => x.description, w: 40, t: 'teks' },
  { h: 'Nominal (Rp)', f: (x) => Number(x.amount) || 0, w: 18, t: 'rupiah', total: true },
];
const isi = tambahSheet;

export default function BackupPanel() {
  const biz = useBusiness();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [rencana, setRencana] = useState(null); // { nama, data } hasil baca file Excel, menunggu konfirmasi
  const fileRef = useRef(null);
  const stamp = toISODate(new Date());
  const usaha = biz?.nama || 'Rental Mobil';
  const sub = () => `${usaha} · Dibuat ${new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}`;

  // Pesanan & pembayaran memakai baris dari bookings; dibangun sekali agar semua sheet konsisten
  const urutPesanan = (r) => [...r].sort((a, b) => String(a.booking_code || '').localeCompare(String(b.booking_code || '')));
  const pembayaran = (bk) => bk.flatMap((b) => (b.payments || []).map((p) => ({ b, p }))).sort((x, y) => (tgl(x.p.at) || 0) - (tgl(y.p.at) || 0));

  async function jalankan(kunci) {
    setBusy(kunci); setErr(''); setInfo('');
    try {
      const wb = await buatWorkbook();
      if (kunci === 'pesanan') {
        isi(wb, 'Pesanan', 'Daftar Pesanan', sub(), urutPesanan(await ambil('bookings')), kolomPesanan);
      } else if (kunci === 'pembayaran') {
        isi(wb, 'Pembayaran', 'Riwayat Pembayaran', sub(), pembayaran(await ambil('bookings')), kolomBayar);
      } else if (kunci === 'pelanggan') {
        isi(wb, 'Pelanggan', 'Data Pelanggan', sub(), (await ambil('customers')).sort((a, b) => String(a.full_name).localeCompare(String(b.full_name))), kolomPelanggan);
      } else if (kunci === 'unit') {
        isi(wb, 'Unit', 'Unit Armada', sub(), (await ambil('vehicles')).sort((a, b) => String(a.plate_number).localeCompare(String(b.plate_number))), kolomUnit);
      } else if (kunci === 'biaya') {
        const [e, v] = await Promise.all([ambil('expenses'), ambil('vehicles')]);
        isi(wb, 'Biaya', 'Biaya Operasional', sub(), e.sort((a, b) => (tgl(b.expense_date) || 0) - (tgl(a.expense_date) || 0)), kolomBiaya(Object.fromEntries(v.map((x) => [x.id, x.plate_number]))));
      } else if (kunci === 'lengkap') {
        const semua = {};
        for (const n of KOLEKSI) semua[n] = await ambil(n);
        const plat = Object.fromEntries(semua.vehicles.map((x) => [x.id, x.plate_number]));
        isi(wb, 'Pesanan', 'Daftar Pesanan', sub(), urutPesanan(semua.bookings), kolomPesanan);
        isi(wb, 'Pembayaran', 'Riwayat Pembayaran', sub(), pembayaran(semua.bookings), kolomBayar);
        isi(wb, 'Pelanggan', 'Data Pelanggan', sub(), semua.customers, kolomPelanggan);
        isi(wb, 'Unit', 'Unit Armada', sub(), semua.vehicles, kolomUnit);
        isi(wb, 'Biaya', 'Biaya Operasional', sub(), semua.expenses, kolomBiaya(plat));
        tulisDataPulih(wb, semua); // sheet tersembunyi untuk impor/pemulihan
      }
      const nama = kunci === 'lengkap' ? `cadangan-lengkap-${stamp}.xlsx` : `${kunci}-${stamp}.xlsx`;
      await unduhWorkbook(wb, nama);
      setInfo(`${nama} berhasil diunduh.`);
    } catch (e) { console.error(e); setErr('Gagal membuat file Excel. Periksa koneksi lalu coba lagi.'); }
    finally { setBusy(''); }
  }

  async function pilihFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr(''); setInfo(''); setRencana(null); setBusy('baca');
    try {
      const data = bacaDataPulih(await bacaWorkbook(file));
      if (!data) throw new Error('Bukan file cadangan lengkap. Pilih file “cadangan-lengkap-….xlsx” yang diunduh dari aplikasi ini.');
      setRencana({ nama: file.name, data });
    } catch (x) { setErr(x.message || 'File Excel tidak bisa dibaca.'); }
    finally { setBusy(''); }
  }

  async function pulihkan() {
    if (!rencana) return;
    if (!confirm('Impor data dari Excel? Data dengan ID yang sama akan ditimpa. Data lain yang sudah ada tidak dihapus.')) return;
    setBusy('impor'); setErr(''); setInfo('');
    try {
      const antrian = [];
      for (const n of KOLEKSI) for (const d of rencana.data[n] || []) {
        const { id, ...isiDoc } = d;
        if (id) antrian.push([n, id, dariJson(isiDoc, Timestamp)]);
      }
      for (let i = 0; i < antrian.length; i += 400) {
        const batch = writeBatch(db);
        antrian.slice(i, i + 400).forEach(([n, id, data]) => batch.set(doc(db, n, id), data));
        await batch.commit();
      }
      setInfo(`Impor selesai: ${antrian.length} data dipulihkan.`);
      setRencana(null);
    } catch (x) { console.error(x); setErr('Impor gagal. Tidak ada koneksi atau akses ditolak. Coba lagi.'); }
    finally { setBusy(''); }
  }

  const Tombol = ({ k, t, d, ikon: Ikon = FileSpreadsheet }) => (
    <button onClick={() => jalankan(k)} disabled={!!busy} className="w-full text-left bg-mist rounded-xl p-3 flex items-center gap-3 disabled:opacity-50">
      <Ikon size={20} className="text-petrol shrink-0" />
      <span><b className="block">{busy === k ? 'Membuat file…' : t}</b><span className="text-xs text-ink/60">{d}</span></span>
    </button>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/70">Firebase gratis tidak punya backup otomatis. Unduh data secara berkala (misalnya sebulan sekali) dan simpan di Google Drive atau PC. File Excel (.xlsx) bisa dibuka di Excel, Google Sheets, atau WPS.</p>
      <Section title="Cadangan lengkap">
        <Tombol k="lengkap" t="Cadangan lengkap (Excel)" d="Semua tabel dalam satu file, siap diimpor kembali. Foto tidak termasuk." ikon={Download} />
        <button onClick={() => fileRef.current?.click()} disabled={!!busy} className="w-full text-left bg-mist rounded-xl p-3 flex items-center gap-3 disabled:opacity-50">
          <Upload size={20} className="text-petrol shrink-0" />
          <span><b className="block">{busy === 'baca' ? 'Membaca file…' : busy === 'impor' ? 'Mengimpor…' : 'Impor dari Excel'}</b><span className="text-xs text-ink/60">Pulihkan dari file cadangan lengkap (.xlsx)</span></span>
        </button>
        <input ref={fileRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={pilihFile} />
        {rencana && (
          <div className="rounded-xl border border-petrol/30 bg-petrol-soft p-3 text-sm space-y-2">
            <p className="font-semibold break-all">{rencana.nama}</p>
            <ul className="text-ink/80">{KOLEKSI.map((n) => <li key={n} className="flex justify-between"><span>{NAMA_KOLEKSI[n]}</span><span className="font-semibold">{(rencana.data[n] || []).length} data</span></li>)}</ul>
            <div className="flex gap-2">
              <button onClick={pulihkan} disabled={!!busy} className="flex-1 h-11 rounded-xl bg-petrol text-white font-semibold disabled:opacity-50">{busy === 'impor' ? 'Mengimpor…' : 'Impor sekarang'}</button>
              <button onClick={() => setRencana(null)} disabled={!!busy} className="h-11 px-4 rounded-xl border border-line bg-white font-semibold">Batal</button>
            </div>
          </div>
        )}
      </Section>
      <Section title="Tabel (Excel)">
        <Tombol k="pesanan" t="Pesanan" d="Semua pesanan, tagihan, dan sisa" />
        <Tombol k="pembayaran" t="Pembayaran" d="Riwayat DP dan pelunasan" />
        <Tombol k="pelanggan" t="Pelanggan" d="Tanpa foto KTP dan SIM" />
        <Tombol k="unit" t="Unit armada" d="Tarif, odometer, pajak" />
        <Tombol k="biaya" t="Biaya operasional" d="Servis, oli, cuci, pajak" />
      </Section>
      {info && <Alert tone="info">{info}</Alert>}
      {err && <Alert>{err}</Alert>}
    </div>
  );
}
