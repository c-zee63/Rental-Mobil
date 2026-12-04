'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import BottomNav from '@/components/BottomNav';
import Sidebar from '@/components/Sidebar';
import HelpGuide from '@/components/HelpGuide';
import { BusinessProvider } from '@/context/BusinessContext';

export default function AppLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [user, loading, router]);

  if (loading || !user) {
    return <div className="min-h-dvh grid place-items-center text-ink/60">Memuat…</div>;
  }
  return (
    <BusinessProvider>
      <Sidebar />
      <div className="lg:pl-64">
        <div className="max-w-lg lg:max-w-6xl mx-auto min-h-dvh pb-24 lg:pb-12">
          {children}
        </div>
      </div>
      <BottomNav />
      <HelpGuide />
    </BusinessProvider>
  );
}
