'use client';

import React from 'react';
import { Store } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export default function Banner() {
  const { tenants, isTenantOpen } = useCart();
  const openCount = tenants.filter((t) => isTenantOpen(t.id)).length;

  return (
    <div className="px-3 sm:px-6 pt-3 sm:pt-4 pb-1">
      <div className="rounded-xl bg-white border border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs font-semibold text-slate-500 mb-0.5">
            Sentra Bisnis Center • UIN Raden Fatah Palembang
          </p>
          <h2 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight leading-snug">
            Pesan Makanan &amp; Minuman Antar Stan
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Pilih menu dari beberapa stan sekaligus, lalu bayar via QRIS atau di loket kasir.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <Store className="w-4 h-4 text-slate-600 shrink-0" />
          <div className="text-xs leading-tight">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  openCount > 0 ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span>
                {openCount}/{tenants.length} Stan Buka
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
