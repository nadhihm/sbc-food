'use client';

import React from 'react';
import { Sparkles, Clock, QrCode, ShieldCheck, GraduationCap } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Banner() {
  return (
    <div className="px-4 pt-4 pb-2">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white p-5 sm:p-6 shadow-lg shadow-blue-950/20 border border-blue-800/40"
      >
        <div className="relative z-10 max-w-lg">
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 backdrop-blur-md text-[11px] font-bold text-blue-200">
              <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
              <span>SBC UIN Raden Fatah</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-400/30 backdrop-blur-md text-[11px] font-bold text-orange-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Multi-Tenant Pintar</span>
            </div>
          </div>

          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white mb-1.5 leading-tight">
            Pesan Sekali, Nikmati Kuliner Berbagai Stan Kampus
          </h2>
          <p className="text-xs sm:text-sm text-blue-100/90 mb-4 line-clamp-2 leading-relaxed">
            Kantin 3D, Pempek Cek Ayu, Aneka Jus Segar, dan Kopi SBC. Bayar terpusat via QRIS atau Kasir Sentral BLU.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-semibold text-white/95">
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-2.5 py-1.5 rounded-xl border border-white/10">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>Antrean Otomatis</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-2.5 py-1.5 rounded-xl border border-white/10">
              <QrCode className="w-3.5 h-3.5 text-amber-300" />
              <span>QRIS BLU Sentral</span>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-xs px-2.5 py-1.5 rounded-xl border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
              <span>Resmi Kampus UIN RF</span>
            </div>
          </div>
        </div>

        <div className="absolute -right-8 -bottom-8 w-52 h-52 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute right-16 -top-10 w-36 h-36 bg-orange-500/20 rounded-full blur-2xl pointer-events-none" />
      </motion.div>
    </div>
  );
}
