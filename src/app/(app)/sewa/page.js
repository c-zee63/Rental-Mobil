'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { collection, doc, limit, onSnapshot, query, setDoc, Timestamp } from 'firebase/firestore';
import { Search, CheckCircle2, Plus } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useFleet } from '@/lib/useFleet';
import { writeSafe } from '@/lib/images';
import { cekBentrok, kodeBookingUnik } from '@/lib/booking';
import { DURASI, hitungBiaya, DENDA_PER_JAM, GRACE_MENIT } from '@/lib/pricing';
import TarifTujuan from '@/components/TarifTujuan';
import KirimInvoice from '@/components/KirimInvoice';
import { normPhone, rupiah, toLocalInput, tglJam } from '@/lib/format';
import CustomerSheet from '@/components/CustomerSheet';
import { Alert, Chips, Field, Section, btnGhost, btnPrimary, inputCls } from '@/components/ui';

function defaultStart(param) {
  const d = param ? new Date(`${param}T09:00`) : new Date();
  if (!param) { d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); }
  return toLocalInput(d);
}

function Form() {
  const sp = useSearchParams();
  const { vehicles } = useFleet();

  const [cari, setCari] = useState('');
  const [customers, setCustomers] = useState([]);
  const [cust, setCust] = useState(null); // pelanggan terpilih: { id, ...data }
  const [sheet, setSheet] = useState({ open: false, customer: null });
  const [ignoreBL, setIgnoreBL] = useState(false);

  const [vehicleId, setVehicleId] = useState(sp.get('vehicle') || '');
  const [layanan, setLayanan] = useState('lepas_kunci');
  const [driverFee, setDriverFee] = useState(250000);
  const [durasi, setDurasi] = useState('24h');
  const [qty, setQty] = useState(1);
  const [start, setStart] = useState(() => defaultStart(sp.get('start')));
  const [dp, setDp] = useState(0);
  const [tt, setTt] = useState({ tarifIn: '', totalIn: '', mode: 'tarif', tujuan: '' }); // tarif harian, total biaya, tujuan
  const [deposit, setDeposit] = useState(0);

  const [conflict, setConflict] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);

  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const calc = useMemo(
    () => hitungBiaya({ tarif: tt.tarifIn, total: tt.totalIn, mode: tt.mode, durasi, qty: Number(qty), layanan, driverFee: Number(driverFee) || 0, dp: Number(dp) || 0 }),
    [tt, durasi, qty, layanan, driverFee, dp]
  );
  const startDate = new Date(start);
  const endDate = new Date(startDate.getTime() + calc.hours * 36e5);
  const validTime = !isNaN(startDate);

  // Cek bentrok langsung saat unit/jadwal berubah
  useEffect(() => {
    if (!vehicleId || !validTime) return setConflict(null);
    let alive = true;
    cekBentrok({ vehicleId, start: startDate, end: endDate }).then((c) => alive && setConflict(c)).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicleId, start, calc.hours]);

  useEffect(() => onSnapshot(query(collection(db, 'customers'), limit(500)),
    (sn) => setCustomers(sn.docs.map((d) => ({ id: d.id, ...d.data() }))), console.error), []);

  // Cari berdasarkan nama lengkap, nama kontak HP, nama WhatsApp, NIK, atau No. HP
  const hasil = useMemo(() => {
    const t = cari.trim().toLowerCase();
    if (t.length < 2) return [];
    const d = t.replace(/\D/g, '');
    return customers.filter((c) =>
      [c.full_name, c.contact_name, c.wa_name].some((x) => String(x || '').toLowerCase().includes(t))
      || (d.length >= 3 && ([c.id, c.phone_whatsapp].some((x) => String(x || '').includes(d)) || normPhone(c.phone_whatsapp).includes(normPhone(d)))))
      .sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''))).slice(0, 8);
  }, [customers, cari]);

  const pilih = (c) => { setCust(c); setCari(''); setIgnoreBL(false); setError(''); };

  async function simpan() {
    setError('');
    if (!cust) return setError('Pilih pelanggan dulu.');
    const nik = cust.id;
    if (cust.is_blacklisted && !ignoreBL) return setError('Pelanggan di-blacklist. Centang konfirmasi jika tetap ingin melanjutkan.');
    if (!vehicle) return setError('Pilih unit mobil.');
    if (!calc.rate) return setError('Isi tarif harian atau total biaya.');
    if (Number(dp) < 0) return setError('DP tidak boleh negatif.');
    if (Number(dp) > calc.total) return setError(`DP (${rupiah(Number(dp))}) melebihi total biaya (${rupiah(calc.total)}). Periksa nominalnya.`);
    if (vehicle.status === 'maintenance') return setError('Unit sedang servis.');
    if (!validTime) return setError('Tanggal mulai tidak valid.');
    if (!cust.ktp_url) return setError('Foto KTP pelanggan belum ada. Tekan “Ubah data” untuk melengkapinya.');
    if (!cust.sim_url) return setError('Foto SIM A pelanggan belum ada. Tekan “Ubah data” untuk melengkapinya.');

    setBusy(true);
    try {
      // Validasi final sebelum menyimpan transaksi
      const bentrok = await cekBentrok({ vehicleId, start: startDate, end: endDate });
      if (bentrok) { setConflict(bentrok); throw new Error('Jadwal bentrok dengan pesanan lain. Ubah unit atau waktu.'); }

      const phone = normPhone(cust.phone_whatsapp);

      const ref = doc(collection(db, 'bookings'));
      const data = {
        booking_code: await kodeBookingUnik(), customer_nik: nik, customer_name: cust.full_name, customer_phone: phone,
        vehicle_id: vehicle.id, vehicle_plate: vehicle.plate_number, vehicle_model: vehicle.brand_model,
        service_type: layanan, duration_type: durasi, duration_qty: Number(qty) || 1,
        driver_fee: layanan === 'dengan_sopir' ? Number(driverFee) || 0 : 0, driver_total: calc.sopir,
        daily_rate: calc.rate, usage_days: calc.hari, destination: tt.tujuan.trim(),
        start_datetime: Timestamp.fromDate(startDate), end_datetime: Timestamp.fromDate(endDate),
        total_price: calc.total, dp_paid: Number(dp) || 0, deposit_amount: Number(deposit) || 0,
        overtime_fee: 0, extra_fees: [], extra_total: 0, deposit_returned: false,
        payments: Number(dp) > 0 ? [{ amount: Number(dp), method: 'Tunai', at: Timestamp.now(), note: 'DP' }] : [],
        status: 'booked', created_at: Timestamp.now(),
      };
      await writeSafe(setDoc(ref, data));
      setDone({ id: ref.id, ...data });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <main className="px-4 pt-10 space-y-5 text-center lg:max-w-xl lg:mx-auto">
        <CheckCircle2 size={56} className="text-petrol mx-auto" />
        <div>
          <h1 className="font-display text-2xl font-bold">Pesanan tersimpan</h1>
          <p className="text-ink/70 mt-1">{done.booking_code} · {done.vehicle_plate} · {tglJam(done.start_datetime)}</p>
        </div>
        <div className="space-y-3">
          <KirimInvoice booking={done} jenis="booking" className={btnPrimary} />
          <Link href={`/sewa/serah-terima?booking=${done.id}&type=checkout`} className={btnGhost}>Lakukan serah terima sekarang</Link>
          <button onClick={() => location.assign('/sewa')} className="text-petrol font-semibold">Buat pesanan lain</button>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 lg:px-8 pt-6 lg:pt-8 space-y-4 lg:max-w-3xl lg:mx-auto">
      <h1 className="font-display text-2xl font-bold">Pesanan baru</h1>

      <Section title="Pelanggan">
        {!cust ? (
          <>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/40" />
                <input className={`${inputCls} pl-11`} placeholder="Cari nama, NIK, atau No. HP" value={cari} onChange={(e) => setCari(e.target.value)} />
              </div>
              <button type="button" onClick={() => setSheet({ open: true, customer: null })} aria-label="Tambah pelanggan baru" className="w-12 h-12 shrink-0 rounded-xl bg-petrol text-white grid place-items-center"><Plus size={22} /></button>
            </div>
            {hasil.length > 0 && (
              <ul className="space-y-2">
                {hasil.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => pilih(c)} className="w-full text-left bg-mist rounded-xl p-3 active:bg-petrol-soft">
                      <span className="flex items-center justify-between gap-2"><b className="truncate">{c.full_name}</b>{c.is_blacklisted && <span className="shrink-0 text-xs font-semibold text-white bg-signal rounded-full px-2 py-0.5">Blacklist</span>}</span>
                      <span className="block text-xs text-ink/60 truncate">{c.phone_whatsapp || '-'} · NIK {c.id}{c.contact_name || c.wa_name ? ` · ${[c.contact_name, c.wa_name].filter(Boolean).join(' / ')}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {cari.trim().length >= 2 && !hasil.length && (
              <Alert tone="warn">Pelanggan tidak ditemukan. Tekan tombol + untuk menambah pelanggan baru.</Alert>
            )}
          </>
        ) : (
          <div className="rounded-xl bg-mist p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold truncate">{cust.full_name}</p>
                <p className="text-xs text-ink/60">{cust.phone_whatsapp || '-'} · NIK {cust.id}</p>
                {(cust.contact_name || cust.wa_name) && <p className="text-xs text-ink/60 truncate">{[cust.contact_name && `Kontak: ${cust.contact_name}`, cust.wa_name && `WA: ${cust.wa_name}`].filter(Boolean).join(' · ')}</p>}
              </div>
              <button type="button" onClick={() => setCust(null)} className="text-sm font-semibold text-petrol shrink-0">Ganti</button>
            </div>
            <button type="button" onClick={() => setSheet({ open: true, customer: cust })} className="text-sm font-semibold text-petrol">Ubah data</button>
          </div>
        )}
        {cust && (!cust.ktp_url || !cust.sim_url) && <Alert tone="warn">Foto {[!cust.ktp_url && 'KTP', !cust.sim_url && 'SIM A'].filter(Boolean).join(' dan ')} belum ada. Lengkapi lewat “Ubah data”.</Alert>}
        {cust?.is_blacklisted && (
          <div className="rounded-xl bg-signal text-white p-3 space-y-2">
            <p className="font-bold">PELANGGAN BLACKLIST</p>
            <p className="text-sm">{cust.blacklist_reason || 'Tanpa alasan tercatat.'}</p>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={ignoreBL} onChange={(e) => setIgnoreBL(e.target.checked)} className="w-5 h-5" />
              Saya sadar dan tetap ingin melanjutkan
            </label>
          </div>
        )}
      </Section>

      <Section title="Unit dan jadwal">
        <Field label="Unit">
          <select className={inputCls} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Pilih mobil…</option>
            {vehicles.map((v) => <option key={v.id} value={v.id}>{v.brand_model} · {v.plate_number}{v.status === 'maintenance' ? ' (servis)' : ''}</option>)}
          </select>
        </Field>
        <Field label="Layanan">
          <Chips value={layanan} onChange={setLayanan} options={[['lepas_kunci', 'Lepas kunci'], ['dengan_sopir', 'Dengan sopir']]} />
        </Field>
        {layanan === 'dengan_sopir' && (
          <Field label="Biaya sopir per hari"><input className={inputCls} inputMode="numeric" value={driverFee} onChange={(e) => setDriverFee(e.target.value)} /></Field>
        )}
        <Field label="Durasi">
          <Chips value={durasi} onChange={setDurasi} options={Object.entries(DURASI).map(([k, d]) => [k, d.label])} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={durasi === '7d' ? 'Jumlah minggu' : durasi === '12h' ? 'Jumlah paket 12 jam' : 'Jumlah hari'}>
            <input className={inputCls} type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Mulai"><input className={inputCls} type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        </div>
        {validTime && <p className="text-sm text-ink/70">Selesai: <b>{tglJam(endDate)}</b></p>}
        {conflict && (
          <Alert tone="danger">
            Bentrok! {vehicle?.plate_number} sudah dipesan {conflict.customer_name} ({tglJam(conflict.start_datetime)} – {tglJam(conflict.end_datetime)}).
          </Alert>
        )}
      </Section>

      <Section title="Biaya">
        <TarifTujuan f={tt} setF={setTt} calc={calc} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="DP dibayar"><input className={inputCls} inputMode="numeric" value={dp} onChange={(e) => setDp(e.target.value)} /></Field>
          <Field label="Deposit"><input className={inputCls} inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></Field>
        </div>
        <dl className="text-sm space-y-1.5 border-t border-line pt-3">
          <div className="flex justify-between"><dt>Tarif harian</dt><dd>{rupiah(calc.rate)}</dd></div>
          <div className="flex justify-between"><dt>Hari pemakaian</dt><dd>{String(calc.hari).replace('.', ',')} hari</dd></div>
          <div className="flex justify-between"><dt>Sewa</dt><dd>{rupiah(calc.sewa)}</dd></div>
          {calc.sopir > 0 && <div className="flex justify-between"><dt>Sopir</dt><dd>{rupiah(calc.sopir)}</dd></div>}
          <div className="flex justify-between font-semibold"><dt>Total biaya</dt><dd>{rupiah(calc.total)}</dd></div>
          <div className="flex justify-between"><dt>DP</dt><dd>- {rupiah(Number(dp) || 0)}</dd></div>
          <div className="flex justify-between text-base font-bold text-petrol"><dt>Sisa tagihan</dt><dd>{rupiah(calc.sisa)}</dd></div>
          <p className="text-xs text-ink/60 pt-1">Denda overtime: {DENDA_PER_JAM * 100}% tarif harian per jam setelah toleransi {GRACE_MENIT} menit.</p>
        </dl>
      </Section>

      {error && <Alert>{error}</Alert>}
      <button onClick={simpan} disabled={busy || !cust} className={`${btnPrimary} w-full`}>{busy ? 'Menyimpan…' : 'Simpan pesanan'}</button>
      {!cust && <p className="text-center text-sm text-ink/60">Pilih pelanggan dulu, atau tambah pelanggan baru dengan tombol +.</p>}
      <CustomerSheet open={sheet.open} customer={sheet.customer} onClose={() => setSheet({ open: false, customer: null })} onSaved={pilih} />
    </main>
  );
}

export default function SewaPage() { return <Suspense><Form /></Suspense>; }
