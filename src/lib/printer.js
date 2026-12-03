/* ============================================================
 * Cetak invoice ke printer A4 biasa (USB / Bluetooth / Wi-Fi yang sudah terpasang di sistem).
 * Aplikasi hanya membuka dialog cetak browser; pemilihan printer dilakukan di dialog tersebut.
 * Pengaturan disimpan per perangkat (localStorage).
 * ============================================================ */
const KEY = 'printer_cfg_v1';
export const CFG_DEFAULT = {
  metode: 'whatsapp',   // 'whatsapp' | 'print'  -> aksi utama tombol invoice
};

export function bacaCfg() {
  try { return { ...CFG_DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...CFG_DEFAULT }; }
}
export function simpanCfg(c) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* penyimpanan penuh/diblokir */ }
  window.dispatchEvent(new Event('printer-cfg'));
}

const layarSentuh = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');

/**
 * Komputer: PDF dimuat di iframe tersembunyi lalu dialog cetak langsung dibuka.
 *   Hasil 'dialog' (dialog terbuka) atau 'tab' (iframe gagal, PDF dibuka di tab baru).
 * HP/tablet: browser HP tidak bisa mencetak PDF dari iframe, jadi PDF dibagikan (pilih aplikasi cetak) atau diunduh.
 *   Hasil 'bagikan' atau 'unduh'.
 */
export async function cetakBlobPdf(blob, filename = 'Invoice.pdf') {
  if (layarSentuh()) {
    const file = new File([blob], filename, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: filename }); return 'bagikan'; }
      catch (e) { if (e?.name === 'AbortError') return 'bagikan'; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    return 'unduh';
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none';
    f.src = url;
    const bersih = () => setTimeout(() => { f.remove(); URL.revokeObjectURL(url); }, 120000);
    let selesai = false;
    f.onload = () => {
      if (selesai) return; selesai = true;
      try { f.contentWindow.focus(); f.contentWindow.print(); resolve('dialog'); }
      catch { window.open(url, '_blank'); resolve('tab'); }
      bersih();
    };
    document.body.appendChild(f);
  });
}

/** Buat PDF invoice lalu langsung buka proses cetak. Hasil: 'dialog' | 'tab' | 'bagikan' | 'unduh' */
export async function cetakInvoice(b, jenis, biz) {
  const { buatInvoicePdf } = await import('@/lib/invoicePdf');
  const { blob, filename } = await buatInvoicePdf(b, jenis, biz);
  return cetakBlobPdf(blob, filename);
}

export const PESAN_HASIL = {
  dialog: 'Dialog cetak dibuka. Pilih printer lalu tekan Cetak.',
  tab: 'PDF dibuka di tab baru. Tekan ikon cetak di sana.',
  bagikan: 'Pilih aplikasi cetak atau printer dari menu yang terbuka.',
  unduh: 'PDF sudah diunduh. Buka file tersebut lalu pilih Cetak.',
};

export const pesanGalat = (e) => (e?.name === 'AbortError' ? '' : String(e?.message || 'Periksa printer lalu coba lagi.'));
