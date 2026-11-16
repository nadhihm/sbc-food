'use client';

import React from 'react';
import { Sparkles, Clock, QrCode, ShieldCheck } from 'lucide-react';

export default function Banner() {
  return (
    <div className="px-4 pt-4 pb-2">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 text-white p-5 shadow-sm">
        <div className="relative z-10 max-w-lg">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-semibold text-white mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            <span>Smart Foodcourt SBC Terpadu</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-1.5 leading-snug">
            Pesan Sekali, Makan dari Banyak Stan Sekaligus
          </h2>
          <p className="text-xs sm:text-sm text-orange-100 mb-4 line-clamp-2">
            Pilih menu dari Kantin 3D, Pempek Cek Ayu, hingga Jus Segar. Bayar terpusat via QRIS atau Kasir BLU tanpa bolak-balik antre.
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-white/90">
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-200" />
              <span>Cepat & Praktis</span>
            </div>
            <div className="flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-amber-200" />
              <span>QRIS Terpusat</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-amber-200" />
              <span>Resmi BLU Kampus</span>
            </div>
          </div>
        </div>

        {/* Decorative blur rings */}
        <div className="absolute -right-8 -bottom-8 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute right-12 -top-12 w-32 h-32 bg-amber-300/20 rounded-full blur-xl pointer-events-none" />
      </div>
    </div>
  );
}
