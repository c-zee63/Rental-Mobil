'use client';
import { useState } from 'react';
import { Printer } from 'lucide-react';
import { useBusiness } from '@/context/BusinessContext';
import { usePrinterCfg } from '@/lib/usePrinterCfg';
import { PESAN_HASIL, cetakInvoice, pesanGalat } from '@/lib/printer';
import { Alert, Chips, Field, Section, btnGhost } from '@/components/ui';

const contohBooking = () => ({
  booking_code: 'TES-0001', customer_name: 'Pelanggan Contoh', customer_phone: '0812-0000-0000',
  vehicle_model: 'Toyota Avanza', vehicle_plate: 'DN 1234 AB', service_type: 'lepas_kunci',
  start_datetime: new Date(), end_datetime: new Date(Date.now() + 86400000 * 2),
  total_price: 700000, dp_paid: 300000, payments: [], extra_fees: [],
});

export default function PrinterSettings() {
  const biz = useBusiness();
  const [cfg, ubah] = usePrinterCfg();
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function tes() {
    setBusy(true); setMsg(null);
    try { setMsg({ tone: 'info', text: PESAN_HASIL[await cetakInvoice(contohBooking(), 'booking', biz)] }); }
    catch (e) { const t = pesanGalat(e); if (t) setMsg({ tone: 'danger', text: t }); }
    finally { setBusy(false); }
  }

  return (
    <Section title="Kirim dan cetak invoice">
      <p className="text-xs text-ink/60">Pilihan ini tersimpan otomatis dan hanya berlaku di perangkat ini.</p>

      <Field label="Metode kirim utama" hint="Menentukan aksi tombol invoice. Metode satunya tetap ada sebagai tautan kecil di bawah tombol.">
        <Chips options={[['whatsapp', 'WhatsApp'], ['print', 'Cetak (print)']]} value={cfg.metode} onChange={(v) => ubah({ metode: v })} />
      </Field>

      <div className="rounded-xl bg-mist border border-line px-3 py-3 text-sm space-y-2">
        <p className="font-semibold">Printer A4 (USB, Bluetooth, atau Wi-Fi)</p>
        <p>Jika memilih <b>Cetak</b>, dialog cetak langsung terbuka dan Anda memilih printer di sana. Printer harus sudah terpasang di perangkat ini:</p>
        <ul className="list-disc pl-5 space-y-1 text-ink/80">
          <li><b>USB:</b> colok kabel, lalu tambahkan di Windows (Settings → Printers &amp; scanners) atau Mac (System Settings → Printers).</li>
          <li><b>Bluetooth:</b> pasangkan dulu di pengaturan Bluetooth perangkat, lalu tambahkan sebagai printer.</li>
          <li><b>HP Android:</b> aktifkan layanan cetak (mis. Mopria atau plugin merek printer), lalu pilih printer dari menu cetak.</li>
        </ul>
        <p className="text-ink/70">Di komputer, dialog cetak muncul langsung. Di HP, PDF dibagikan atau diunduh, lalu dicetak dari aplikasi pembuka PDF.</p>
      </div>

      <button type="button" onClick={tes} disabled={busy} className={`${btnGhost} w-full disabled:opacity-50`}>
        <span className="flex items-center gap-2"><Printer size={18} />{busy ? 'Memproses…' : 'Tes cetak'}</span>
      </button>
      {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
    </Section>
  );
}
