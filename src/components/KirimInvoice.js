'use client';
import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { useBusiness } from '@/context/BusinessContext';
import { buatInvoicePdf } from '@/lib/invoicePdf';
import { PESAN_HASIL, cetakInvoice, pesanGalat } from '@/lib/printer';
import { usePrinterCfg } from '@/lib/usePrinterCfg';
import { invoiceText, waUrl } from '@/lib/whatsapp';

/**
 * Tombol invoice. Aksi utama mengikuti Pengaturan > "Metode kirim utama" (per perangkat):
 *  - WhatsApp: membuat PDF, lalu menu Bagikan (HP) atau unduh (PC) + tautan WhatsApp.
 *  - Cetak: PDF dibuat lalu dialog cetak browser langsung terbuka (printer A4 USB/Bluetooth/Wi-Fi yang terpasang di sistem).
 * Metode yang tidak dipilih tetap tersedia sebagai tautan kecil di bawah tombol.
 */
export default function KirimInvoice({ booking, jenis = 'booking', label = 'Kirim invoice PDF via WhatsApp', className = 'h-12 rounded-xl bg-petrol text-white font-semibold px-5' }) {
  const biz = useBusiness();
  const [cfg] = usePrinterCfg();
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');
  const teks = invoiceText(booking, jenis, biz);
  const linkTeks = booking.customer_phone ? waUrl(booking.customer_phone, teks) : null;
  const modeCetak = cfg.metode === 'print';
  const labelCetak = label.replace(/\s*via WhatsApp/i, '').replace(/^Kirim/, 'Cetak');

  async function kirim() {
    setBusy(true); setInfo('');
    try {
      const { blob, filename } = await buatInvoicePdf(booking, jenis, biz);
      const file = new File([blob], filename, { type: 'application/pdf' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text: teks, title: filename }); return; }
        catch (e) { if (e?.name === 'AbortError') return; }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      setInfo('PDF sudah diunduh. Buka WhatsApp, tekan ikon lampiran, lalu pilih file PDF tersebut.');
    } catch {
      setInfo('PDF gagal dibuat. Anda masih bisa mengirim invoice dalam bentuk teks.');
    } finally { setBusy(false); }
  }

  async function cetak() {
    setBusy(true); setInfo('');
    try { setInfo(PESAN_HASIL[await cetakInvoice(booking, jenis, biz)]); }
    catch (e) { const t = pesanGalat(e); if (t) setInfo(`Gagal mencetak: ${t}`); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-2 w-full">
      <button type="button" onClick={modeCetak ? cetak : kirim} disabled={busy} className={`${className} w-full disabled:opacity-60`}>
        <span className="flex items-center justify-center gap-2">
          {modeCetak ? <Printer size={18} /> : <FileText size={18} />}
          {busy ? (modeCetak ? 'Menyiapkan cetak…' : 'Membuat PDF…') : (modeCetak ? labelCetak : label)}
        </span>
      </button>
      {info && <p className="text-sm text-ink/70">{info}</p>}
      <div className="flex flex-wrap justify-center gap-x-5">
        {modeCetak
          ? <button type="button" onClick={kirim} disabled={busy} className="text-sm font-semibold text-petrol py-1 disabled:opacity-60">Atau kirim PDF via WhatsApp</button>
          : <button type="button" onClick={cetak} disabled={busy} className="text-sm font-semibold text-petrol py-1 disabled:opacity-60">Atau cetak ke printer</button>}
        {linkTeks && (
          <a href={linkTeks} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-petrol py-1">
            {info && !modeCetak ? 'Buka chat WhatsApp pelanggan' : 'Kirim teks saja ke nomor pelanggan'}
          </a>
        )}
      </div>
    </div>
  );
}
