'use client';
import { useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { Plus, Search, ShieldAlert } from 'lucide-react';
import { db } from '@/lib/firebase';
import { normPhone } from '@/lib/format';
import CustomerSheet from '@/components/CustomerSheet';
import { Cols, inputCls } from '@/components/ui';

export default function PelangganPage() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState({ open: false, customer: null });

  useEffect(() => onSnapshot(query(collection(db, 'customers'), limit(500)),
    (s) => setRows(s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''))), console.error), []);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const d = t.replace(/\D/g, '');
    return rows.filter((c) => !t
      || [c.full_name, c.contact_name, c.wa_name].some((x) => String(x || '').toLowerCase().includes(t))
      || (d.length >= 3 && ([c.id, c.phone_whatsapp].some((x) => String(x || '').includes(d)) || normPhone(c.phone_whatsapp).includes(normPhone(d)))));
  }, [rows, q]);

  return (
    <main className="px-4 lg:px-8 pt-6 lg:pt-8 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">Pelanggan</h1>
        <button onClick={() => setSheet({ open: true, customer: null })} className="h-10 px-4 rounded-full bg-petrol text-white text-sm font-semibold flex items-center gap-1.5"><Plus size={16} /> Pelanggan</button>
      </div>
      <div className="relative lg:max-w-md">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/40" />
        <input className={`${inputCls} pl-11`} placeholder="Cari nama, NIK, atau No. HP" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-3">
        {list.map((c) => (
          <li key={c.id}>
            <button onClick={() => setSheet({ open: true, customer: c })} className="w-full text-left bg-white border border-line rounded-xl p-3 active:bg-mist">
              <div className="flex items-start justify-between gap-2">
                <b className="min-w-0 truncate">{c.full_name}</b>
                {c.is_blacklisted && <span className="shrink-0 flex items-center gap-1 text-xs font-semibold text-white bg-signal rounded-full px-2.5 py-1"><ShieldAlert size={12} />Blacklist</span>}
              </div>
              <Cols items={[['NIK', c.id], ['No. HP', c.phone_whatsapp || '-']]} />
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-sm text-ink/60">{rows.length ? 'Tidak ada pelanggan yang cocok.' : 'Belum ada pelanggan. Tekan “+ Pelanggan” untuk menambah.'}</p>}
      <CustomerSheet open={sheet.open} customer={sheet.customer} onClose={() => setSheet({ open: false, customer: null })} />
    </main>
  );
}
