'use client';

import React, { useState } from 'react';
import { ShoppingBag, Utensils, ReceiptText, MapPin, Search } from 'lucide-react';
import { useCart } from '@/context/CartContext';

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
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            {/* Brand Logo */}
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-sm shadow-orange-500/30">
                <Utensils className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 tracking-tight text-lg">
                    SBC Food
                  </span>
                  <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                    BLU Sentral
                  </span>
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Smart Foodcourt UIN Raden Fatah
                </p>
              </div>
            </div>

            {/* Actions: Table Badge, History, Cart */}
            <div className="flex items-center gap-2">
              {/* Table Selector Button */}
              <button
                type="button"
                onClick={() => setShowTableModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-orange-600" />
                <span>
                  {orderType === 'dine-in' ? `Meja ${tableNumber}` : 'Bungkus'}
                </span>
              </button>

              {/* Order History */}
              <button
                type="button"
                onClick={onOpenHistory}
                className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                title="Pesanan Saya"
              >
                <ReceiptText className="w-5 h-5" />
                {orders.length > 0 && (
                  <span className="absolute 1 top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </button>

              {/* Cart Button */}
              <button
                type="button"
                onClick={onOpenCart}
                className="relative flex items-center gap-2 px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-medium text-xs shadow-sm shadow-orange-600/30 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span className="hidden sm:inline">Keranjang</span>
                {totalItems > 0 && (
                  <span className="w-5 h-5 rounded-full bg-white text-orange-600 text-xs font-bold flex items-center justify-center">
                    {totalItems}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari pempek, ayam geprek, es teh, jus..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition text-slate-800 placeholder-slate-400"
            />
          </div>
        </div>
      </header>

      {/* Table & Order Type Modal */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-slate-100">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Pengaturan Meja & Pemesanan
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Pilih apakah makan di tempat (Dine-in) atau bawa pulang (Takeaway).
            </p>

            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => setOrderType('dine-in')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  orderType === 'dine-in'
                    ? 'bg-orange-50 border-orange-500 text-orange-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Makan di Tempat
              </button>
              <button
                type="button"
                onClick={() => setOrderType('takeaway')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  orderType === 'takeaway'
                    ? 'bg-orange-50 border-orange-500 text-orange-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Bungkus (Takeaway)
              </button>
            </div>

            {orderType === 'dine-in' && (
              <div className="mb-5">
                <label className="block text-xs font-medium text-slate-700 mb-2">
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
                        className={`py-2 text-xs font-bold rounded-lg border transition cursor-pointer ${
                          tempTable === num
                            ? 'bg-orange-600 text-white border-orange-600'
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

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveTable}
                className="px-4 py-2 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
