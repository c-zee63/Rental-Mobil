import {
  Timestamp, collection, doc, getDoc, getDocsFromServer, query, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';

// PIN reset disimpan sebagai hash (SHA-256 + salt acak) di settings/security, bukan teks asli.
// Catatan: ini pengaman agar tidak terhapus tidak sengaja (mis. HP dipinjam saat masih login),
// bukan pengganti login Firebase.
const REF = () => doc(db, 'settings', 'security');
export const PIN_MIN = 4;
export const PIN_MAX = 8;
export const pinValid = (p) => new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`).test(p || '');

async function sha256(teks) {
  if (!globalThis.crypto?.subtle) throw new Error('Browser tidak mendukung penyimpanan PIN aman. Buka aplikasi lewat alamat https.');
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(teks));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const garam = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function bacaKeamanan() {
  try { return (await getDoc(REF())).data() || null; } catch { return null; }
}

export async function simpanPin(pin) {
  if (!pinValid(pin)) throw new Error(`PIN harus ${PIN_MIN}–${PIN_MAX} angka.`);
  const salt = garam();
  const hash = await sha256(`${salt}:${pin}`);
  if (typeof navigator !== 'undefined' && !navigator.onLine) throw new Error('Menyimpan PIN butuh internet. Sambungkan dulu lalu coba lagi.');
  await Promise.race([
    setDoc(REF(), { salt, hash, pin_updated_at: Timestamp.now() }, { merge: true }),
    new Promise((_, no) => setTimeout(() => no(new Error('Koneksi lambat, PIN belum tersimpan. Coba lagi.')), 10000)),
  ]);
}

export async function cekPin(pin) {
  const s = await bacaKeamanan();
  if (!s?.hash) return false;
  return (await sha256(`${s.salt}:${pin}`)) === s.hash;
}

// Hitung isi yang akan dihapus. Selalu dibaca dari server (bukan cache) supaya tidak ada yang terlewat.
export async function ambilCakupan() {
  const baca = (q) => getDocsFromServer(q);
  const [b, h, e, f, v] = await Promise.all([
    baca(collection(db, 'bookings')),
    baca(collection(db, 'handovers')),
    baca(collection(db, 'expenses')),
    baca(query(collection(db, 'images'), where('kind', '==', 'receipt'))), // hanya foto nota biaya; foto KTP/SIM pelanggan TIDAK ikut
    baca(collection(db, 'vehicles')),
  ]);
  const notaId = new Set(f.docs.map((d) => d.id));
  e.docs.forEach((d) => { if (d.data().receipt_id) notaId.add(d.data().receipt_id); });
  return {
    bookings: b.docs.map((d) => d.ref),
    handovers: h.docs.map((d) => d.ref),
    expenses: e.docs.map((d) => d.ref),
    notaRefs: [...notaId].map((id) => doc(db, 'images', id)),
    unitDisewa: v.docs.filter((d) => d.data().status === 'on_rent').map((d) => d.ref),
  };
}

// Hapus semua riwayat transaksi. TIDAK menyentuh: pelanggan (+foto KTP/SIM), unit armada, pengaturan usaha.
// Unit yang masih berstatus "Disewa" dikembalikan ke "Tersedia" karena pesanannya ikut hilang.
export async function resetRiwayat(cakupan, onProgress = () => {}) {
  const hapus = [...cakupan.bookings, ...cakupan.handovers, ...cakupan.expenses, ...cakupan.notaRefs];
  const total = hapus.length + cakupan.unitDisewa.length;
  let selesai = 0;
  const TAKAR = 400; // batas Firestore 500 operasi per batch
  for (let i = 0; i < hapus.length; i += TAKAR) {
    const batch = writeBatch(db);
    hapus.slice(i, i + TAKAR).forEach((r) => batch.delete(r));
    await batch.commit();
    selesai += Math.min(TAKAR, hapus.length - i);
    onProgress(selesai, total);
  }
  for (let i = 0; i < cakupan.unitDisewa.length; i += TAKAR) {
    const batch = writeBatch(db);
    cakupan.unitDisewa.slice(i, i + TAKAR).forEach((r) => batch.update(r, { status: 'available' }));
    await batch.commit();
    selesai += Math.min(TAKAR, cakupan.unitDisewa.length - i);
    onProgress(selesai, total);
  }
  await setDoc(REF(), { last_reset_at: Timestamp.now() }, { merge: true });
}
