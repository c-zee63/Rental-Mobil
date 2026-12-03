'use client';
import { rupiah } from '@/lib/format';
import { Field, inputCls } from '@/components/ui';

/**
 * Kolom Tarif harian + Tujuan (bersebelahan) dan Total biaya.
 * Ubah Tarif -> Total ikut berubah. Ubah Total -> Tarif = Total / hari pemakaian.
 * f = { tarifIn, totalIn, mode ('tarif'|'total'), tujuan }; calc = hasil hitungBiaya.
 */
export default function TarifTujuan({ f, setF, calc }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tarif harian (Rp)">
          <input className={inputCls} inputMode="numeric" placeholder="0"
            value={f.mode === 'tarif' ? f.tarifIn : calc.rate}
            onChange={(e) => setF({ ...f, mode: 'tarif', tarifIn: e.target.value.replace(/\D/g, '') })} />
        </Field>
        <Field label="Tujuan">
          <input className={inputCls} placeholder="Mis. Palu - Poso" value={f.tujuan}
            onChange={(e) => setF({ ...f, tujuan: e.target.value })} />
        </Field>
      </div>
      <Field label="Total biaya (Rp)" hint={`Hari pemakaian: ${String(calc.hari).replace('.', ',')} hari. Jika total diubah, tarif harian otomatis = total ÷ hari pemakaian${calc.sopir ? ' (setelah dikurangi biaya sopir)' : ''}.`}>
        <input className={inputCls} inputMode="numeric" placeholder="0"
          value={f.mode === 'total' ? f.totalIn : calc.total}
          onChange={(e) => setF({ ...f, mode: 'total', totalIn: e.target.value.replace(/\D/g, '') })} />
      </Field>
    </>
  );
}
