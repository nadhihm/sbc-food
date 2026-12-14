'use client';

import React from 'react';
import { Sparkles, Clock, QrCode, ShieldCheck, GraduationCap } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Banner() {
  return (
    <div className="px-4 sm:px-6 pt-4 pb-2">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-950 via-blue-900 to-slate-900 text-white p-6 sm:p-7 shadow-sm border border-blue-800/40"
      >
        <div className="relative z-10 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 backdrop-blur-md text-xs font-bold text-blue-200">
              <GraduationCap className="w-4 h-4 text-blue-300" />
              <span>SBC UIN Raden Fatah</span>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white/10 border border-white/20 backdrop-blur-md text-xs font-bold text-white">
              <Sparkles className="w-4 h-4 text-blue-300" />
              <span>Multi-Tenant Terpadu</span>
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white mb-2 leading-tight">
            Pesan Sekali, Nikmati Kuliner Berbagai Stan Kampus
          </h2>
          <p className="text-sm sm:text-base text-blue-100/90 mb-5 leading-relaxed">
            Kantin 3D, Ayam Geprek Mbak&apos;e, Kedai Mama Focus B, dan Martabak &amp; Takoyaki 73. Bayar praktis terpusat via QRIS atau Kasir Sentral BLU.
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-semibold text-white/95">
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-md border border-white/10">
              <Clock className="w-4 h-4 text-blue-300" />
              <span>Pesanan Langsung ke Dapur</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-md border border-white/10">
              <QrCode className="w-4 h-4 text-blue-300" />
              <span>QRIS BLU Sentral</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-md border border-white/10">
              <ShieldCheck className="w-4 h-4 text-blue-300" />
              <span>Resmi Kampus UIN RF</span>
            </div>
          </div>
        </div>

        <div className="absolute -right-8 -bottom-8 w-60 h-60 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      </motion.div>
    </div>
  );
}
