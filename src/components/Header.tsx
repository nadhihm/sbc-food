'use client';

import React, { useState } from 'react';
import { ShoppingBag, Utensils, ReceiptText, MapPin, Search, X, GraduationCap } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { motion, AnimatePresence } from 'framer-motion';

interface HeaderProps {
  onOpenCart: () => void;
  onOpenHistory: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export default function Header({
  onOpenCart,
  onOpenHistory,
  searchQuery,
  setSearchQuery,
}: HeaderProps) {
  const { totalItems, tableNumber, setTableNumber, orderType, setOrderType, orders } =
    useCart();
  const [showTableModal, setShowTableModal] = useState(false);
  const [tempTable, setTempTable] = useState(tableNumber);

  const handleSaveTable = () => {
    setTableNumber(tempTable);
    setShowTableModal(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <motion.div
                whileHover={{ rotate: 10, scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-orange-500 flex items-center justify-center text-white shadow-md shadow-blue-900/20"
              >
                <Utensils className="w-5 h-5" />
              </motion.div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-slate-900 tracking-tight text-lg">
                    SBC Food
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200/80 px-2 py-0.5 rounded-full tracking-wide">
                    <GraduationCap className="w-3 h-3 text-blue-600" />
                    <span>BLU UIN RF</span>
                  </span>
                </div>
                <p className="text-[11px] text-blue-900/70 font-semibold hidden sm:block">
                  Sentra Kuliner Mahasiswa UIN Raden Fatah
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setShowTableModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-xs font-semibold transition cursor-pointer border border-slate-200/60"
              >
                <MapPin className="w-3.5 h-3.5 text-blue-700" />
                <span>
                  {orderType === 'dine-in' ? `Meja ${tableNumber}` : 'Bungkus'}
                </span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={onOpenHistory}
                className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition cursor-pointer border border-transparent hover:border-slate-200"
                title="Riwayat Transaksi"
              >
                <ReceiptText className="w-5 h-5 text-blue-900" />
                {orders.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-blue-600 ring-2 ring-white" />
                )}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={onOpenCart}
                className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-md shadow-orange-600/25 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Keranjang</span>
                <AnimatePresence>
                  {totalItems > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="w-5 h-5 rounded-full bg-white text-orange-600 text-xs font-extrabold flex items-center justify-center shadow-xs"
                    >
                      {totalItems}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </div>

          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-blue-950/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari pempek, ayam geprek, mie, es teh, jus..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm bg-slate-100/90 hover:bg-slate-100 focus:bg-white border border-slate-200 focus:border-blue-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition text-slate-800 placeholder-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <AnimatePresence>
        {showTableModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setShowTableModal(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 z-10"
            >
              <h3 className="text-base font-bold text-slate-900 mb-1">
                Pilih Tipe Pesanan
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Pilih makan di tempat (Dine-in) atau bungkus (Takeaway).
              </p>

              <div className="flex gap-2 mb-4">
                <button
                  type="button"
                  onClick={() => setOrderType('dine-in')}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    orderType === 'dine-in'
                      ? 'bg-blue-50 border-blue-600 text-blue-800 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Makan di Tempat
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('takeaway')}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    orderType === 'takeaway'
                      ? 'bg-blue-50 border-blue-600 text-blue-800 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Bungkus (Takeaway)
                </button>
              </div>

              {orderType === 'dine-in' && (
                <div className="mb-5">
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Nomor Meja SBC Food
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: 15 }, (_, i) => {
                      const num = (i + 1).toString().padStart(2, '0');
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setTempTable(num)}
                          className={`py-2 text-xs font-extrabold rounded-xl border transition cursor-pointer ${
                            tempTable === num
                              ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowTableModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveTable}
                  className="px-5 py-2 text-xs font-bold bg-blue-700 hover:bg-blue-800 text-white rounded-xl cursor-pointer shadow-sm shadow-blue-800/30"
                >
                  Simpan Meja
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
