'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, CalendarDays, ClipboardList, Home, LogOut, MapPin, Plus, Settings, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useBusiness } from '@/context/BusinessContext';

const ITEMS = [
  { href: '/', label: 'Beranda', Icon: Home },
  { href: '/jadwal', label: 'Jadwal', Icon: CalendarDays },
  { href: '/pesanan', label: 'Pesanan', Icon: ClipboardList },
  { href: '/armada', label: 'Armada', Icon: MapPin },
  { href: '/pelanggan', label: 'Pelanggan', Icon: Users },
  { href: '/laporan', label: 'Laporan', Icon: BarChart3 },
  { href: '/pengaturan', label: 'Pengaturan', Icon: Settings },
];

// Menu samping: hanya tampil di layar lebar (laptop/desktop). Di HP dipakai BottomNav.
export default function Sidebar() {
  const path = usePathname();
  const { user, logout } = useAuth();
  const biz = useBusiness();
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 z-[1000] w-64 flex-col bg-white border-r border-line">
      <div className="px-5 pt-6 pb-4 flex items-center gap-3 min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {biz.logo && <img src={biz.logo} alt="" className="w-10 h-10 rounded-lg object-contain border border-line shrink-0" />}
        <p className="font-display font-bold text-lg leading-tight truncate">{biz.nama || 'Rental Mobil'}</p>
      </div>

      <Link href="/sewa" className="mx-4 mb-3 h-12 rounded-xl bg-petrol text-white font-semibold flex items-center justify-center gap-2 active:bg-petrol-dark">
        <Plus size={20} /> Sewa baru
      </Link>

      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 space-y-1">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 h-11 px-3 rounded-xl text-sm font-semibold ${active ? 'bg-petrol-soft text-petrol-dark' : 'text-ink/70 hover:bg-mist'}`}>
              <Icon size={20} className={active ? 'text-petrol' : 'text-ink/50'} />{label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line p-4 space-y-2">
        {user?.email && <p className="text-xs text-ink/50 truncate">{user.email}</p>}
        <button onClick={logout} className="w-full h-10 rounded-xl border border-line flex items-center justify-center gap-2 text-sm font-semibold hover:bg-mist">
          <LogOut size={16} /> Keluar
        </button>
      </div>
    </aside>
  );
}
