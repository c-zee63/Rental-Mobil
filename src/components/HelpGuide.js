'use client';
import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Sheet } from '@/components/ui';

const Contoh = ({ children }) => <div className="bg-petrol-soft text-petrol-dark rounded-lg px-3 py-2 text-sm mt-2"><b>Contoh: </b>{children}</div>;
const Langkah = ({ children }) => <ol className="list-decimal pl-5 space-y-1 text-sm mt-2">{children}</ol>;

function Bab({ judul, children, buka }) {
  return (
    <details open={buka} className="bg-white border border-line rounded-xl px-4 py-3 group">
      <summary className="font-semibold cursor-pointer">{judul}</summary>
      <div className="text-sm text-ink/80 mt-2 space-y-2">{children}</div>
    </details>
  );
}

export default function HelpGuide() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Panduan penggunaan"
        className="fixed right-3 bottom-24 lg:right-6 lg:bottom-6 z-[900] w-11 h-11 rounded-full bg-petrol text-white grid place-items-center shadow-lg">
        <HelpCircle size={24} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Panduan penggunaan">
        <div className="space-y-2">
          <Bab judul="1. Mulai cepat: urutan pertama kali pakai" buka>
            <Langkah>
              <li>Buka <b>Beranda → Pengaturan</b>, isi nama usaha, alamat, telepon, dan logo.</li>
              <li>Buka <b>Armada → + Unit</b>, tambahkan semua mobil.</li>
              <li>Buat pesanan lewat tombol hijau <b>+Sewa</b>.</li>
              <li>Saat mobil keluar, tekan <b>Serah Terima</b>. Saat kembali, tekan <b>Terima Unit</b>.</li>
              <li>Catat pembayaran dan kirim invoice PDF lewat WhatsApp.</li>
              <li>Lihat untung-rugi di menu <b>Laporan</b>.</li>
            </Langkah>
          </Bab>

          <Bab judul="2. Pengaturan usaha dan logo">
            <p>Data ini muncul di kop PDF invoice dan pesan WhatsApp. Logo diperkecil otomatis. Isi juga rekening atau QRIS agar tampil di invoice yang masih ada sisa tagihan.</p>
            <Contoh>Nama “Rental Sejahtera”, alamat “Jl. Sudirman No. 5, Palu”, telepon 0812-0000-0000, rekening “BCA 1234567890 a.n. Budi”.</Contoh>
          </Bab>

          <Bab judul="3. Armada: tambah dan ubah unit">
            <p>Isi plat, model, odometer, batas ganti oli (km), dan jatuh tempo pajak STNK. Data ini memicu <b>kartu peringatan</b> di Beranda: oli ≤ 500 km lagi dan pajak H-30.</p>
            <Contoh>Avanza B 1234 XYZ, odometer 45.000, ganti oli di 50.000, pajak 10 Maret 2027. Saat odometer mencapai 49.600, kartu “Ganti oli 400 km lagi” muncul.</Contoh>
            <p>Status unit: <b>Available</b>, <b>On-Rent</b> (otomatis berubah saat serah terima), atau <b>Servis</b> (unit tidak bisa dipesan).</p>
          </Bab>

          <Bab judul="4. +Sewa: membuat pesanan">
            <Langkah>
              <li>Ketik nama, NIK, atau No. HP pelanggan di kolom cari, lalu ketuk hasilnya. Pencarian juga membaca nama kontak HP dan nama WhatsApp yang Anda isi di data pelanggan.</li>
              <li>Pelanggan belum ada? Ketuk tombol <b>+</b> di samping kolom cari, isi datanya, lalu simpan. Pelanggan baru langsung terpilih. Foto KTP dan SIM A diunggah di form pelanggan.</li>
              <li>Pilih unit, layanan (lepas kunci atau dengan sopir), durasi, dan waktu mulai.</li>
              <li>Isi DP dan deposit. Total dan sisa tagihan dihitung otomatis.</li>
              <li>Tekan <b>Simpan pesanan</b>.</li>
            </Langkah>
            <Contoh>Budi sewa Avanza 2 hari (24 jam × 2) mulai Sabtu 09:00 → Rp900.000. Dengan sopir Rp250.000/hari → +Rp500.000 = Rp1.400.000. DP Rp300.000 → sisa Rp1.100.000.</Contoh>
            <p>Peringatan merah muncul bila jadwal <b>bentrok</b> dengan pesanan lain pada unit yang sama. Pelanggan blacklist ditandai merah dan perlu konfirmasi untuk lanjut. Tarif harian diisi bebas per pesanan (bersama kolom Tujuan). Total biaya = tarif × hari pemakaian; bila Total biaya diubah, tarif harian otomatis menjadi total ÷ hari pemakaian. 12 jam dihitung 0,5 hari, mingguan 7 hari.</p>
          </Bab>

          <Bab judul="5. Jadwal: timeline 14 hari">
            <p>Setiap baris adalah satu mobil. Warna: putih = tersedia, hijau tua = Booked, kuning = On-Rent, abu-abu = selesai. Sentuh kotak putih untuk membuat pesanan di tanggal itu, atau sentuh kotak berwarna untuk melihat detail dan aksi cepat. Panah di kanan atas menggeser 7 hari.</p>
          </Bab>

          <Bab judul="6. Serah terima dan terima unit">
            <p><b>Serah Terima</b> (mobil keluar): isi odometer, level bensin, checklist kelengkapan, dan catatan kondisi (baret, penyok). Status berubah menjadi On-Rent.</p>
            <p><b>Terima Unit</b> (mobil kembali): selain data di atas, aplikasi menghitung denda overtime dan menyediakan kolom biaya tambahan (kerusakan, BBM kurang, cuci), lalu pembayaran pelunasan.</p>
            <Contoh>Mobil kembali terlambat 3 jam. Toleransi 60 menit, sisa 2 jam × 10% × Rp450.000 = denda Rp90.000. BBM kurang Rp50.000. Total tagihan bertambah Rp140.000.</Contoh>
          </Bab>

          <Bab judul="7. Pembayaran dan invoice PDF">
            <Langkah>
              <li>Beranda → <b>Pesanan</b> → pilih pesanan.</li>
              <li>Di bagian <b>Pembayaran</b>, isi nominal (kosong = lunasi sisa), pilih Tunai/Transfer/QRIS, tekan <b>Catat pembayaran</b>.</li>
              <li>Tekan <b>Kirim invoice PDF via WhatsApp</b>. PDF dibuat otomatis, lalu menu Bagikan terbuka. Pilih WhatsApp, lalu pilih chat pelanggan.</li>
            </Langkah>
            <p><b>Mau mencetak?</b> Buka <b>Pengaturan → Kirim dan cetak invoice</b> dan pilih metode <b>Cetak</b>. Setelah itu tombol invoice langsung membuka dialog cetak (pilih printer A4 yang sudah terpasang di komputer). Di HP, PDF dibagikan atau diunduh lalu dicetak dari aplikasi PDF. Pengaturan ini berlaku per perangkat.</p>
            <p>Jika HP/PC tidak mendukung berbagi file, PDF diunduh dan Anda melampirkannya manual di WhatsApp. Tombol kecil di bawahnya mengirim versi teks langsung ke nomor pelanggan. Pesanan yang sudah lunas menghasilkan <b>Kwitansi Pelunasan</b> dengan cap LUNAS.</p>
          </Bab>

          <Bab judul="8. Perpanjang sewa">
            <p>Dari Beranda (tombol <b>Extend</b>) atau detail pesanan. Pilih tambahan +12 jam sampai +3 hari. Aplikasi menolak bila bentrok dengan pesanan berikutnya.</p>
            <Contoh>Tambah 1 hari = +Rp450.000 pada total tagihan, jam selesai bergeser 24 jam.</Contoh>
          </Bab>

          <Bab judul="9. Biaya dan laporan profit">
            <p>Di <b>Laporan → + Biaya</b>, catat servis, oli, cuci, atau pajak per unit, boleh dengan foto nota. Profit bersih = pendapatan − biaya, per unit dan total, per bulan atau semua periode. Piutang (belum tertagih) tampil di kartu hijau. Ketuk kartu unit untuk melihat riwayat sewa, pembayaran, dan biaya unit itu; ketuk catatan biaya untuk melihat detail dan foto nota.</p>
            <Contoh>Catat “Ganti oli Rp350.000” dengan odometer 50.000 dan interval 5.000 km → pengingat oli berikutnya otomatis di 55.000 km.</Contoh>
          </Bab>

          <Bab judul="10. Pelanggan, pesanan, dan blacklist">
            <p><b>Pelanggan</b>: tambah pelanggan baru dengan tombol <b>+ Pelanggan</b> (NIK, nama, nama kontak HP, nama WhatsApp, No. HP, alamat, kontak darurat, No. SIM, foto KTP/SIM, catatan), cari berdasarkan nama/NIK/No. HP, ubah data, atau tandai <b>Blacklist</b> dengan alasan. <b>Pesanan</b>: daftar semua pesanan dengan filter “Belum lunas”, bisa dicari berdasarkan nama, plat, atau kode. Pesanan berstatus Booked bisa diubah atau dibatalkan: tekan <b>Batalkan pesanan</b> di kartu pesanan (daftar Pesanan), di halaman detail, atau di menu Jadwal (ketuk kotak booking di timeline). Saat batal dan sudah ada DP, Anda memilih DP hangus (jadi pendapatan) atau dikembalikan. Jadwal unit otomatis kosong lagi.</p>
          </Bab>

          <Bab judul="11. Peta GPS dan peringatan kecepatan">
            <p>Menu <b>Armada → Peta GPS</b> menampilkan pin semua unit. Pin merah berarti melaju di atas 100 km/jam. Isi kolom GPS di <b>Armada → Daftar unit → ikon pensil</b>.</p>
            <p><b>Pilihan A, link</b> (paling mudah): isi link buka aplikasi dan link pantau publik (share link) dari vendor. Lokasi pin diisi manual lewat latitude/longitude.</p>
            <p><b>Pilihan B, API JSON</b> (otomatis): bila vendor punya API, pilih “Pakai API JSON”, isi URL data, autentikasi, dan path lat/lng/kecepatan, lalu tekan <b>Uji koneksi</b> untuk melihat hasilnya. Preset Traccar tersedia.</p>
            <Contoh>Traccar: URL <code>https://server-anda/api/positions?deviceId={'{device_id}'}</code>, autentikasi Username:Sandi, path <code>0.latitude</code>, <code>0.longitude</code>, <code>0.speed</code>, <code>0.fixTime</code>, satuan knot.</Contoh>
            <p>Vendor yang login lewat sesi atau tanda tangan (misalnya Wialon atau Navixy) tidak bisa dipakai langsung dengan satu URL. Pakai pilihan A untuk vendor tersebut. Data otomatis hanya diperbarui saat Beranda atau Armada terbuka.</p>
          </Bab>

          <Bab judul="12. Cadangkan data">
            <p>Firebase gratis tidak punya backup otomatis. Buka <b>Laporan</b>, ketuk ikon unduh di bagian paling atas, lalu unduh file Excel (.xlsx) setiap bulan, lalu simpan di Google Drive atau PC. Untuk memulihkan data, pakai tombol “Impor dari Excel” dengan file “cadangan lengkap”. Foto KTP/SIM tidak ikut diunduh.</p>
          </Bab>

          <Bab judul="13. Pasang di HP dan bekerja tanpa sinyal">
            <p><b>Android (Chrome)</b>: menu ⋮ → Instal aplikasi. <b>iPhone (Safari)</b>: Bagikan → Tambahkan ke Layar Utama. Buka aplikasi sekali saat ada sinyal. Setelah itu data dan halaman tetap bisa dibuka saat sinyal lemah, dan perubahan tersinkron sendiri begitu sinyal kembali.</p>
            <p>Hal yang tetap butuh sinyal: login pertama kali, peta baru, dan data GPS otomatis.</p>
          </Bab>

          <Bab judul="14. Menambah pengguna kedua (login sendiri)">
            <p>Setiap orang punya email dan sandi sendiri, jadi tidak perlu memakai email pemilik. Akun dibuat oleh pemilik di Firebase (tidak lewat aplikasi, agar aman).</p>
            <Langkah>
              <li>Buka <b>console.firebase.google.com</b>, pilih project, lalu <b>Build → Authentication → Users → Add user</b>.</li>
              <li>Isi email dan sandi untuk orang kedua, lalu <b>Add user</b>.</li>
              <li>Berikan email dan sandi itu kepadanya. Ia login di halaman login aplikasi yang sama.</li>
              <li>Untuk mencabut akses: di daftar Users klik ⋮ → <b>Disable account</b> atau <b>Delete account</b>. Sesi yang sedang aktif bisa bertahan sampai sekitar 1 jam.</li>
            </Langkah>
            <Contoh>Email <b>kasir@rentalku.com</b>, sandi buatan pemilik. Email boleh karangan, tetapi tombol “Lupa sandi?” hanya bekerja bila emailnya asli dan bisa menerima surat.</Contoh>
            <p>Semua pengguna punya akses penuh ke data. Tambahkan hanya orang yang dipercaya, dan biarkan pilihan “Enable create (sign-up)” di Authentication → Settings tetap mati.</p>
          </Bab>

          <Bab judul="15. Reset data latihan (mulai pemakaian sungguhan)">
            <p>Setelah selesai berlatih, buka <b>Pengaturan</b>, geser ke bagian bawah, lalu ke <b>Mulai pemakaian sungguhan</b>. Pertama kali, buat PIN (4–8 angka). Setelah itu tekan <b>Reset data latihan</b>.</p>
            <p>Yang dihapus: semua pesanan, serah terima, catatan biaya, dan foto nota. Yang tetap aman: <b>pelanggan (termasuk foto KTP dan SIM)</b>, unit armada, dan pengaturan usaha. Unit yang masih berstatus Disewa dikembalikan ke Tersedia.</p>
            <p>Anjuran: unduh cadangan dulu (tersedia di jendela reset). Perlu internet. Lupa PIN? Tekan <b>Lupa PIN?</b> lalu masukkan kata sandi akun login.</p>
          </Bab>

          <Bab judul="16. Masalah yang sering muncul">
            <p><b>“Bentrok”</b>: unit sudah dipesan di jam itu, pilih unit atau jam lain. <b>Peta kosong</b>: unit belum punya koordinat. <b>PDF tidak masuk WhatsApp</b>: gunakan menu Bagikan, atau lampirkan PDF yang terunduh secara manual. <b>Uji koneksi GPS gagal</b>: periksa https, CORS, dan autentikasi.</p>
          </Bab>
        </div>
      </Sheet>
    </>
  );
}
