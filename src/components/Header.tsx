'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ShoppingBag, Utensils, ReceiptText, MapPin, Search, X, GraduationCap, Check, ChefHat } from 'lucide-react';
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
  const {
    totalItems,
    tableNumber,
    setTableNumber,
    orderType,
    setOrderType,
    orders,
    showTableModal,
    setShowTableModal,
  } = useCart();

  const [tempTable, setTempTable] = useState(tableNumber || '01');

  useEffect(() => {
    if (tableNumber) setTempTable(tableNumber);
  }, [tableNumber]);

  const handleSaveTable = () => {
    setTableNumber(tempTable);
    setShowTableModal(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3.5">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Brand Logo & Campus Identity */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <motion.div
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 rounded-lg bg-blue-900 flex items-center justify-center text-white shadow-sm"
              >
                <Utensils className="w-4 h-4 sm:w-5 sm:h-5 text-blue-100" />
              </motion.div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="font-extrabold text-blue-950 tracking-tight text-base sm:text-xl whitespace-nowrap">
                    SBC Food
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 px-1.5 sm:px-2.5 py-0.5 rounded-md whitespace-nowrap">
                    <GraduationCap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-700 shrink-0" />
                    <span>BLU UIN RF</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium hidden sm:block truncate">
                  Sentra Kuliner Terpadu UIN Raden Fatah Palembang
                </p>
              </div>
            </div>

            {/* Actions: Table Badge, Orders History, Cart */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowTableModal(true)}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] sm:text-sm font-bold border border-slate-300 transition cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-700 shrink-0" />
                <span>
                  {orderType === 'dine-in' ? (
                    tableNumber ? `Meja ${tableNumber}` : 'Pilih Meja'
                  ) : (
                    <>
                      <span className="sm:hidden">Bungkus</span>
                      <span className="hidden sm:inline">Bungkus / Takeaway</span>
                    </>
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenHistory}
                className="relative p-2 sm:p-2.5 rounded-lg text-slate-700 hover:bg-slate-100 transition cursor-pointer border border-slate-200 shrink-0"
                title="Riwayat Transaksi"
              >
                <ReceiptText className="w-4 h-4 sm:w-5 sm:h-5 text-blue-950" />
                {orders.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-blue-600 ring-2 ring-white" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenCart}
                className="relative flex items-center gap-1.5 sm:gap-2.5 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer shrink-0"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Keranjang</span>
                <AnimatePresence>
                  {totalItems > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                      className="w-5 h-5 rounded-md bg-white text-blue-900 text-xs font-black flex items-center justify-center shadow-xs"
                    >
                      {totalItems}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-3.5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari pempek, ayam geprek, mie ayam, es teh jumbo, jus buah..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-slate-100/90 hover:bg-slate-100 focus:bg-white border border-slate-300 focus:border-blue-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/15 transition text-slate-800 placeholder-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Table Selection Modal (Initial & Interactive) */}
      <AnimatePresence>
        {showTableModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
              onClick={() => {
                if (tableNumber) setShowTableModal(false);
              }}
            />

            <div className="relative bg-white rounded-lg max-w-md w-full max-h-[92dvh] flex flex-col shadow-2xl border border-slate-300 z-10 my-auto overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between shrink-0">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-800 text-xs font-bold mb-1 border border-blue-200">
                    <GraduationCap className="w-3.5 h-3.5 text-blue-700" />
                    <span>Sentra SBC UIN Raden Fatah</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-blue-950">
                    Selamat Datang! Mau Duduk di Mana?
                  </h3>
                </div>
                {tableNumber && (
                  <button
                    type="button"
                    onClick={() => setShowTableModal(false)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="p-4 sm:p-5 overflow-y-auto flex-1 min-h-0 space-y-4 bg-white">
                <p className="text-xs text-slate-600">
                  Silakan pilih opsi makan di tempat dengan nomor meja Anda, atau pilih bungkus (Takeaway).
                </p>

                {/* Dine-in vs Takeaway Toggle */}
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setOrderType('dine-in')}
                    className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer flex items-center justify-center gap-2 ${
                      orderType === 'dine-in'
                        ? 'bg-blue-900 border-blue-900 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Makan di Tempat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType('takeaway')}
                    className={`flex-1 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer flex items-center justify-center gap-2 ${
                      orderType === 'takeaway'
                        ? 'bg-blue-900 border-blue-900 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Bungkus (Takeaway)</span>
                  </button>
                </div>

                {/* Table Numbers Grid (Only for Dine-in) */}
                {orderType === 'dine-in' && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Pilih Nomor Meja SBC Food
                      </label>
                      <span className="text-xs font-semibold text-blue-900">
                        Terpilih: <strong>Meja {tempTable}</strong>
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: 15 }, (_, i) => {
                        const num = (i + 1).toString().padStart(2, '0');
                        const isSelected = tempTable === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setTempTable(num)}
                            className={`py-2.5 text-sm font-black rounded-lg border transition cursor-pointer ${
                              isSelected
                                ? 'bg-blue-900 text-white border-blue-900 shadow-sm'
                                : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100 hover:border-slate-400'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Submit CTA */}
              <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2 shrink-0">
                {tableNumber && (
                  <button
                    type="button"
                    onClick={() => setShowTableModal(false)}
                    className="px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveTable}
                  className="flex-1 py-3 text-xs sm:text-sm font-extrabold bg-blue-900 hover:bg-blue-800 text-white rounded-lg cursor-pointer shadow-sm transition flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {orderType === 'dine-in'
                      ? `Lanjut Pesan di Meja ${tempTable}`
                      : 'Lanjut Pesan Bungkus'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
