'use client';
import { useEffect, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { loadImage, saveImage, toDataUrl, writeSafe } from '@/lib/images';
import { normPhone } from '@/lib/format';
import PhotoField from '@/components/PhotoField';
import { Alert, Chips, Field, Sheet, btnPrimary, inputCls } from '@/components/ui';

const KOSONG = {
  nik: '', full_name: '', contact_name: '', wa_name: '', phone_whatsapp: '', address: '',
  emergency_name: '', emergency_phone: '', sim_number: '', notes: '',
  ktp_url: '', sim_url: '', is_blacklisted: false, blacklist_reason: '',
};

/**
 * Form data pelanggan (tambah baru atau ubah).
 * customer = null -> tambah baru; customer = {id, ...} -> ubah (NIK tidak bisa diganti).
 * onSaved(pelanggan) dipanggil setelah tersimpan.
 */
export default function CustomerSheet({ open, onClose, customer, onSaved }) {
  const baru = !customer;
  const [f, setF] = useState(KOSONG);
  const [ktp, setKtp] = useState(null);
  const [sim, setSim] = useState(null);
  const [ktpPrev, setKtpPrev] = useState('');
  const [simPrev, setSimPrev] = useState('');
  const [riwayat, setRiwayat] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErr(''); setKtp(null); setSim(null); setKtpPrev(''); setSimPrev(''); setRiwayat(null);
    if (customer) {
      setF({ ...KOSONG, ...customer, nik: customer.id });
      loadImage(customer.ktp_url).then(setKtpPrev);
      loadImage(customer.sim_url).then(setSimPrev);
      getDocs(query(collection(db, 'bookings'), where('customer_nik', '==', customer.id))).then((s) => setRiwayat(s.size)).catch(() => {});
    } else setF(KOSONG);
  }, [open, customer]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function simpan() {
    setErr('');
    const nik = String(f.nik).replace(/\D/g, '');
    if (nik.length !== 16) return setErr('NIK harus 16 digit.');
    if (!f.full_name.trim()) return setErr('Nama lengkap wajib diisi.');
    if (!f.phone_whatsapp.trim()) return setErr('No. HP wajib diisi.');
    if (f.is_blacklisted && !f.blacklist_reason.trim()) return setErr('Isi alasan blacklist.');
    setBusy(true);
    try {
      if (baru) {
        try { if ((await getDoc(doc(db, 'customers', nik))).exists()) throw new Error('NIK ini sudah terdaftar. Cari lewat daftar pelanggan lalu ubah datanya.'); }
        catch (e) { if (e.message?.startsWith('NIK ini')) throw e; /* offline: lanjut */ }
      }
      let ktp_url = f.ktp_url, sim_url = f.sim_url;
      try {
        const [kd, sd] = await Promise.all([ktp ? toDataUrl(ktp) : null, sim ? toDataUrl(sim) : null]);
        if (kd) ktp_url = await saveImage(`ktp_${nik}`, kd, { kind: 'ktp', customer_nik: nik });
        if (sd) sim_url = await saveImage(`sim_${nik}`, sd, { kind: 'sim', customer_nik: nik });
      } catch { throw new Error('Foto KTP/SIM gagal diproses. Coba pilih ulang fotonya.'); }

      const t = (x) => String(x || '').trim();
      const data = {
        nik, full_name: t(f.full_name), contact_name: t(f.contact_name), wa_name: t(f.wa_name),
        phone_whatsapp: normPhone(f.phone_whatsapp), address: t(f.address),
        emergency_name: t(f.emergency_name), emergency_phone: normPhone(f.emergency_phone),
        sim_number: t(f.sim_number), notes: t(f.notes), ktp_url: ktp_url || '', sim_url: sim_url || '',
        is_blacklisted: !!f.is_blacklisted, blacklist_reason: f.is_blacklisted ? t(f.blacklist_reason) : '',
      };
      await writeSafe(setDoc(doc(db, 'customers', nik), data, { merge: true }));
      onSaved?.({ id: nik, ...data });
      onClose();
    } catch (e) { setErr(e.message || 'Gagal menyimpan. Coba lagi.'); }
    finally { setBusy(false); }
  }

  return (
    <Sheet open={open} onClose={onClose} title={baru ? 'Pelanggan baru' : f.full_name || 'Ubah pelanggan'}>
      <div className="space-y-4">
        {!baru && riwayat != null && <p className="text-sm text-ink/70">{riwayat} kali menyewa</p>}

        <section className="bg-white rounded-2xl border border-line p-4 space-y-3">
          <h3 className="font-display font-bold">Identitas</h3>
          <Field label="NIK (16 digit)"><input className={inputCls} inputMode="numeric" maxLength={16} value={f.nik} disabled={!baru} onChange={set('nik')} /></Field>
          <Field label="Nama lengkap (sesuai KTP)"><input className={inputCls} value={f.full_name} onChange={set('full_name')} /></Field>
          <Field label="No. SIM" hint="Opsional"><input className={inputCls} value={f.sim_number} onChange={set('sim_number')} /></Field>
          <Field label="Alamat" hint="Opsional"><textarea className={`${inputCls} h-24 py-3`} value={f.address} onChange={set('address')} /></Field>
        </section>

        <section className="bg-white rounded-2xl border border-line p-4 space-y-3">
          <h3 className="font-display font-bold">Kontak</h3>
          <Field label="No. HP"><input className={inputCls} inputMode="tel" value={f.phone_whatsapp} onChange={set('phone_whatsapp')} placeholder="08xxxxxxxxxx" /></Field>
          <Field label="Nama kontak di HP" hint="Nama pelanggan yang tersimpan di kontak HP Anda. Opsional."><input className={inputCls} value={f.contact_name} onChange={set('contact_name')} /></Field>
          <Field label="Nama WhatsApp" hint="Nama profil WhatsApp pelanggan. Opsional."><input className={inputCls} value={f.wa_name} onChange={set('wa_name')} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kontak darurat"><input className={inputCls} value={f.emergency_name} onChange={set('emergency_name')} placeholder="Nama" /></Field>
            <Field label="No. kontak darurat"><input className={inputCls} inputMode="tel" value={f.emergency_phone} onChange={set('emergency_phone')} /></Field>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-line p-4 space-y-3">
          <h3 className="font-display font-bold">Dokumen</h3>
          <div className="grid grid-cols-2 gap-3">
            <PhotoField label="Foto KTP" file={ktp} url={ktpPrev} onChange={setKtp} camera={false} />
            <PhotoField label="Foto SIM A" file={sim} url={simPrev} onChange={setSim} camera={false} />
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-line p-4 space-y-3">
          <h3 className="font-display font-bold">Status dan catatan</h3>
          <Chips value={f.is_blacklisted ? 'bl' : 'ok'} onChange={(v) => setF((p) => ({ ...p, is_blacklisted: v === 'bl' }))} options={[['ok', 'Normal'], ['bl', 'Blacklist']]} />
          {f.is_blacklisted && <Field label="Alasan blacklist"><input className={inputCls} value={f.blacklist_reason} onChange={set('blacklist_reason')} placeholder="Mis. unit dikembalikan rusak, tidak bayar" /></Field>}
          <Field label="Catatan" hint="Opsional"><textarea className={`${inputCls} h-24 py-3`} value={f.notes} onChange={set('notes')} /></Field>
        </section>

        {err && <Alert>{err}</Alert>}
        <button onClick={simpan} disabled={busy} className={`${btnPrimary} w-full`}>{busy ? 'Menyimpan…' : baru ? 'Simpan pelanggan' : 'Simpan perubahan'}</button>
      </div>
    </Sheet>
  );
}
