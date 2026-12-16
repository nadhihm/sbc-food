'use client';

import React from 'react';
import { Sparkles, Clock, QrCode, ShieldCheck, GraduationCap } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Banner() {
  return (
    <div className="px-3 sm:px-6 pt-3 sm:pt-4 pb-2">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-950 via-blue-900 to-slate-900 text-white p-4 sm:p-7 shadow-sm border border-blue-800/40"
      >
        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-2.5 sm:mb-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 backdrop-blur-md text-[11px] sm:text-xs font-bold text-blue-200">
              <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-300" />
              <span>SBC UIN Raden Fatah</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md bg-white/10 border border-white/20 backdrop-blur-md text-[11px] sm:text-xs font-bold text-white">
              <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-300" />
              <span>Multi-Tenant Terpadu</span>
            </div>
          </div>

          <h2 className="text-xl sm:text-3xl font-black tracking-tight text-white mb-1.5 sm:mb-2 leading-tight">
            Pesan Sekali, Nikmati Kuliner Berbagai Stan Kampus
          </h2>
          <p className="text-xs sm:text-base text-blue-100/90 mb-4 sm:mb-5 leading-relaxed">
            Kantin 3D, Ayam Geprek Mbak&apos;e, Kedai Mama Focus B, dan Martabak &amp; Takoyaki 73. Bayar praktis terpusat via QRIS atau Kasir Sentral BLU.
          </p>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] sm:text-sm font-semibold text-white/95">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-white/10 backdrop-blur-xs px-2.5 sm:px-3 py-1.5 rounded-md border border-white/10">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-300 shrink-0" />
              <span>Pesanan Langsung ke Dapur</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 bg-white/10 backdrop-blur-xs px-2.5 sm:px-3 py-1.5 rounded-md border border-white/10">
              <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-300 shrink-0" />
              <span>QRIS BLU Sentral</span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 bg-white/10 backdrop-blur-xs px-2.5 sm:px-3 py-1.5 rounded-md border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-300 shrink-0" />
              <span>Resmi Kampus UIN RF</span>
            </div>
          </div>
        </div>

        <div className="absolute -right-8 -bottom-8 w-60 h-60 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      </motion.div>
    </div>
  );
}
