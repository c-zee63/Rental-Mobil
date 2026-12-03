'use client';
import { useEffect, useState } from 'react';
import { CFG_DEFAULT, bacaCfg, simpanCfg } from '@/lib/printer';

/** [cfg, ubah(parsial)] — dibaca dari localStorage perangkat ini; sinkron antar komponen. */
export function usePrinterCfg() {
  const [cfg, setCfg] = useState(CFG_DEFAULT);
  useEffect(() => {
    const baca = () => setCfg(bacaCfg());
    baca();
    window.addEventListener('printer-cfg', baca);
    window.addEventListener('storage', baca);
    return () => { window.removeEventListener('printer-cfg', baca); window.removeEventListener('storage', baca); };
  }, []);
  const ubah = (p) => simpanCfg({ ...bacaCfg(), ...p });
  return [cfg, ubah];
}
