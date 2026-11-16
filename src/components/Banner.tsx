'use client';

import React from 'react';
import { Sparkles, Clock, QrCode, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Banner() {
  return (
    <div className="px-4 pt-4 pb-2">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 text-white p-5 sm:p-6 shadow-md shadow-orange-600/15"
      >
        <div className="relative z-10 max-w-lg">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-[11px] font-bold text-white mb-2.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            <span>SBC Foodcourt Terpadu</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mb-1.5 leading-tight">
            Pesan Sekali, Nikmati Menu Berbagai Stan Sekaligus
          </h2>
          <p className="text-xs sm:text-sm text-orange-100 mb-4 line-clamp-2 leading-relaxed">
            Kantin 3D, Pempek Cek Ayu, Aneka Jus, hingga Kopi SBC. Bayar praktis via QRIS atau Kasir Sentral BLU.
          </p>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-semibold text-white/95">
            <div className="flex items-center gap-1.5 bg-black/15 backdrop-blur-xs px-2.5 py-1 rounded-lg">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>Antrean Otomatis</span>
            </div>
            <div className="flex items-center gap-1.5 bg-black/15 backdrop-blur-xs px-2.5 py-1 rounded-lg">
              <QrCode className="w-3.5 h-3.5 text-amber-300" />
              <span>QRIS Terpusat</span>
            </div>
            <div className="flex items-center gap-1.5 bg-black/15 backdrop-blur-xs px-2.5 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>Resmi BLU Kampus</span>
            </div>
          </div>
        </div>

        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute right-12 -top-12 w-36 h-36 bg-amber-300/20 rounded-full blur-xl pointer-events-none" />
      </motion.div>
    </div>
  );
}
