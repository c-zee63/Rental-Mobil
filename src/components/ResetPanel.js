'use client';
import { useEffect, useRef, useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { AlertTriangle, KeyRound, RotateCcw } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { PIN_MAX, PIN_MIN, ambilCakupan, bacaKeamanan, cekPin, pinValid, resetRiwayat, simpanPin } from '@/lib/resetData';
import { tglJam } from '@/lib/format';
import BackupPanel from '@/components/BackupPanel';
import { Alert, Field, Section, Sheet, btnGhost, btnPrimary, inputCls } from '@/components/ui';

const angka = (set) => (e) => set(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX));
const PinInput = ({ value, onChange, placeholder = `${PIN_MIN}–${PIN_MAX} angka`, ...r }) => (
  <input className={inputCls} type="password" inputMode="numeric" autoComplete="off" maxLength={PIN_MAX}
    value={value} onChange={angka(onChange)} placeholder={placeholder} {...r} />
);
const pesanOffline = 'Tidak bisa terhubung ke server. Reset hanya bisa dilakukan saat ada internet.';
const nf = (n) => n.toLocaleString('id-ID');

export default function ResetPanel() {
  const [sec, setSec] = useState(undefined); // undefined = memuat, null = belum ada PIN
  const [mode, setMode] = useState(null); // null | 'reset' | 'ubah' | 'lupa'
  const [sibuk, setSibuk] = useState(false); // true saat penghapusan berjalan: pop-up tidak boleh ditutup
  const muat = async () => setSec(await bacaKeamanan());
  useEffect(() => { muat(); }, []);

  const adaPin = !!sec?.hash;
  const tutup = () => { setMode(null); muat(); };

  return (
    <Section title="Mulai pemakaian sungguhan">
      <p className="text-sm text-ink/70">
        Hapus semua riwayat transaksi hasil latihan (pesanan, serah terima, biaya, dan foto nota) supaya laporan mulai dari nol.
        Data <b>pelanggan</b>, unit armada, dan pengaturan usaha <b>tidak</b> dihapus. Dilindungi PIN.
      </p>

      {sec === undefined && <p className="text-sm text-ink/60">Memuat…</p>}

      {sec === null && <BuatPin onSelesai={muat} />}

      {adaPin && (
        <div className="space-y-2">
          {sec.last_reset_at && <p className="text-xs text-ink/60">Terakhir direset: {tglJam(sec.last_reset_at)}</p>}
          <button onClick={() => setMode('reset')} className="w-full h-12 rounded-xl border-2 border-signal text-signal font-semibold flex items-center justify-center gap-2 active:bg-signal-soft">
            <RotateCcw size={18} /> Reset data latihan…
          </button>
          <div className="flex justify-between text-sm font-semibold text-petrol">
            <button onClick={() => setMode('ubah')} className="py-2 flex items-center gap-1.5"><KeyRound size={14} />Ubah PIN</button>
            <button onClick={() => setMode('lupa')} className="py-2">Lupa PIN?</button>
          </div>
        </div>
      )}

      <Sheet open={mode === 'reset'} onClose={() => { if (!sibuk) tutup(); }} title="Reset data latihan">
        {mode === 'reset' && <ResetForm onTutup={tutup} onBusy={setSibuk} />}
      </Sheet>
      <Sheet open={mode === 'ubah'} onClose={tutup} title="Ubah PIN">
        {mode === 'ubah' && <UbahPin onSelesai={tutup} />}
      </Sheet>
      <Sheet open={mode === 'lupa'} onClose={tutup} title="Atur ulang PIN">
        {mode === 'lupa' && <LupaPin onSelesai={tutup} />}
      </Sheet>
    </Section>
  );
}

// PIN baru + ulangi PIN. Dipakai untuk buat, ubah, dan atur ulang.
function useDuaPin() {
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const err = !pinValid(a) ? `PIN harus ${PIN_MIN}–${PIN_MAX} angka.` : a !== b ? 'Pengulangan PIN tidak sama.' : '';
  return { a, setA, b, setB, err };
}
const DuaPin = ({ p, label = 'PIN baru' }) => (
  <>
    <Field label={label}><PinInput value={p.a} onChange={p.setA} /></Field>
    <Field label="Ulangi PIN"><PinInput value={p.b} onChange={p.setB} placeholder="Ketik ulang PIN" /></Field>
  </>
);

function BuatPin({ onSelesai }) {
  const p = useDuaPin();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function simpan() {
    setBusy(true); setErr('');
    try { await simpanPin(p.a); await onSelesai(); } catch (e) { setErr(e.message || 'PIN gagal disimpan.'); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <Alert tone="warn">Buat PIN dulu. PIN ini diminta setiap kali Anda ingin mereset data. Ingat baik-baik.</Alert>
      <DuaPin p={p} label="PIN reset" />
      {err && <Alert>{err}</Alert>}
      <button onClick={simpan} disabled={busy || !!p.err} className={`${btnPrimary} w-full`}>{busy ? 'Menyimpan…' : 'Simpan PIN'}</button>
    </div>
  );
}

function UbahPin({ onSelesai }) {
  const [lama, setLama] = useState('');
  const p = useDuaPin();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function simpan() {
    setBusy(true); setErr('');
    try {
      if (!(await cekPin(lama))) return setErr('PIN lama salah.');
      await simpanPin(p.a); onSelesai();
    } catch (e) { setErr(e.message || 'PIN gagal diubah.'); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <Field label="PIN lama"><PinInput value={lama} onChange={setLama} placeholder="PIN saat ini" /></Field>
      <DuaPin p={p} />
      {err && <Alert>{err}</Alert>}
      <button onClick={simpan} disabled={busy || !pinValid(lama) || !!p.err} className={`${btnPrimary} w-full`}>{busy ? 'Menyimpan…' : 'Simpan PIN baru'}</button>
    </div>
  );
}

// Lupa PIN: buktikan pemilik akun dengan kata sandi login, lalu buat PIN baru.
function LupaPin({ onSelesai }) {
  const [sandi, setSandi] = useState('');
  const p = useDuaPin();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function simpan() {
    setBusy(true); setErr('');
    try {
      const u = auth.currentUser;
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, sandi));
      await simpanPin(p.a); onSelesai();
    } catch (e) {
      setErr(['auth/wrong-password', 'auth/invalid-credential'].includes(e.code) ? 'Kata sandi salah.' : e.code === 'auth/too-many-requests' ? 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' : e.message || 'Gagal mengatur ulang PIN.');
    } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink/70">Masukkan kata sandi akun yang Anda pakai untuk masuk ke aplikasi, lalu buat PIN baru.</p>
      <Field label="Kata sandi akun"><input className={inputCls} type="password" autoComplete="current-password" value={sandi} onChange={(e) => setSandi(e.target.value)} /></Field>
      <DuaPin p={p} />
      {err && <Alert>{err}</Alert>}
      <button onClick={simpan} disabled={busy || !sandi || !!p.err} className={`${btnPrimary} w-full`}>{busy ? 'Memproses…' : 'Simpan PIN baru'}</button>
    </div>
  );
}

function ResetForm({ onTutup, onBusy }) {
  const [scope, setScope] = useState(null);
  const [pin, setPin] = useState('');
  const [ketik, setKetik] = useState('');
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null);
  const [err, setErr] = useState('');
  const [hasil, setHasil] = useState(null);
  const [kunci, setKunci] = useState(0); // waktu (ms) sampai percobaan PIN dibuka lagi
  const gagal = useRef(0);

  useEffect(() => {
    let hidup = true;
    ambilCakupan().then((s) => hidup && setScope(s)).catch(() => hidup && setErr(pesanOffline));
    return () => { hidup = false; };
  }, []);

  useEffect(() => { onBusy(busy); return () => onBusy(false); }, [busy]); // eslint-disable-line react-hooks/exhaustive-deps
  const terkunci = kunci > Date.now();
  const siap = scope && pinValid(pin) && ketik.trim().toUpperCase() === 'HAPUS' && !busy && !terkunci;

  async function jalankan() {
    setErr(''); setBusy(true);
    try {
      if (!(await cekPin(pin))) {
        gagal.current += 1;
        if (gagal.current >= 5) { setKunci(Date.now() + 30000); setTimeout(() => setKunci(0), 30000); gagal.current = 0; setErr('PIN salah 5 kali. Coba lagi dalam 30 detik.'); }
        else setErr(`PIN salah. Sisa percobaan: ${5 - gagal.current}.`);
        return;
      }
      gagal.current = 0;
      const terbaru = await ambilCakupan(); // baca ulang tepat sebelum menghapus
      await resetRiwayat(terbaru, (a, b) => setProg([a, b]));
      setHasil({ pesanan: terbaru.bookings.length, serah: terbaru.handovers.length, biaya: terbaru.expenses.length, nota: terbaru.notaRefs.length, unit: terbaru.unitDisewa.length });
    } catch (e) {
      console.error(e);
      setErr(navigator.onLine ? 'Reset gagal di tengah jalan. Tekan Reset lagi untuk melanjutkan; data yang tersisa akan dihapus.' : pesanOffline);
    } finally { setBusy(false); }
  }

  if (hasil) {
    return (
      <div className="space-y-3">
        <Alert tone="info">Reset selesai. Riwayat transaksi kini kosong dan siap untuk pemakaian sungguhan.</Alert>
        <ul className="bg-white rounded-xl border border-line p-3 text-sm space-y-1">
          <li className="flex justify-between"><span>Pesanan dihapus</span><b>{nf(hasil.pesanan)}</b></li>
          <li className="flex justify-between"><span>Serah terima dihapus</span><b>{nf(hasil.serah)}</b></li>
          <li className="flex justify-between"><span>Catatan biaya dihapus</span><b>{nf(hasil.biaya)}</b></li>
          <li className="flex justify-between"><span>Foto nota dihapus</span><b>{nf(hasil.nota)}</b></li>
          {hasil.unit > 0 && <li className="flex justify-between"><span>Unit dikembalikan ke Tersedia</span><b>{nf(hasil.unit)}</b></li>}
        </ul>
        <p className="text-xs text-ink/60">Odometer unit tidak diubah. Sesuaikan di menu Armada bila perlu.</p>
        <button onClick={onTutup} className={`${btnPrimary} w-full`}>Selesai</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Alert>Tindakan ini permanen dan tidak bisa dibatalkan.</Alert>

      <div className="bg-white rounded-xl border border-line p-3 text-sm space-y-1">
        <p className="font-semibold flex items-center gap-1.5"><AlertTriangle size={15} className="text-signal" />Akan dihapus</p>
        {scope ? (
          <ul className="space-y-0.5">
            <li className="flex justify-between"><span>Pesanan</span><b>{nf(scope.bookings.length)}</b></li>
            <li className="flex justify-between"><span>Serah terima</span><b>{nf(scope.handovers.length)}</b></li>
            <li className="flex justify-between"><span>Catatan biaya</span><b>{nf(scope.expenses.length)}</b></li>
            <li className="flex justify-between"><span>Foto nota</span><b>{nf(scope.notaRefs.length)}</b></li>
          </ul>
        ) : <p className="text-ink/60">{err ? 'Gagal menghitung data.' : 'Menghitung data…'}</p>}
      </div>

      <div className="bg-petrol-soft text-petrol-dark rounded-xl p-3 text-sm space-y-0.5">
        <p className="font-semibold">Tetap aman</p>
        <p>Pelanggan beserta foto KTP dan SIM · Unit armada · Pengaturan usaha</p>
        {scope?.unitDisewa.length > 0 && <p className="pt-1">{scope.unitDisewa.length} unit berstatus Disewa akan dikembalikan ke Tersedia.</p>}
      </div>

      <details className="bg-white rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-semibold">Unduh cadangan dulu (disarankan)</summary>
        <div className="mt-3"><BackupPanel /></div>
      </details>

      <Field label="PIN reset"><PinInput value={pin} onChange={setPin} placeholder="Masukkan PIN" disabled={busy} /></Field>
      <Field label="Ketik HAPUS untuk memastikan">
        <input className={inputCls} value={ketik} onChange={(e) => setKetik(e.target.value)} autoComplete="off" autoCapitalize="characters" disabled={busy} />
      </Field>

      {prog && busy && <p className="text-sm text-ink/70">Menghapus… {nf(prog[0])} dari {nf(prog[1])}</p>}
      {err && <Alert>{err}</Alert>}

      <div className="flex gap-2">
        <button onClick={jalankan} disabled={!siap} className="flex-1 h-12 rounded-xl bg-signal text-white font-semibold disabled:opacity-40 active:opacity-90">
          {busy ? 'Menghapus…' : 'Reset sekarang'}
        </button>
        <button onClick={onTutup} disabled={busy} className={btnGhost}>Batal</button>
      </div>
    </div>
  );
}
