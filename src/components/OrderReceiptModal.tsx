'use client';

import React from 'react';
import { useCart } from '@/context/CartContext';
import { CheckCircle2, Clock, Store, X, MapPin, GraduationCap } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

interface OrderReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function OrderReceiptModal({
  isOpen,
  onClose,
}: OrderReceiptModalProps) {
  const { activeOrder } = useCart();

  if (!activeOrder) return null;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />

          <div className="relative bg-white rounded-lg max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-300 z-10 my-auto">
            {/* Modal Header - Fixed Height / No Shrink */}
            <div className="bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-950 text-white p-4 sm:p-5 text-center relative border-b border-blue-800 shrink-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup rincian tiket"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-md bg-blue-900 hover:bg-rose-700 text-white transition cursor-pointer border border-blue-700"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-500/20 border border-blue-400/30 text-[11px] font-bold text-blue-200 mb-2">
                <GraduationCap className="w-3.5 h-3.5 text-blue-300" />
                <span>SENTRA SBC BLU UIN RADEN FATAH</span>
              </div>

              <div className="w-11 h-11 bg-emerald-600 rounded-lg flex items-center justify-center mx-auto mb-2 text-white shadow-sm">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <h3 className="text-lg sm:text-xl font-black text-white mb-0.5">
                Pesanan Berhasil Terbit!
              </h3>
              <p className="text-xs text-blue-200 font-mono tracking-wider font-bold">
                {activeOrder.id}
              </p>
            </div>

            {/* Modal Body - Scrollable Area */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 min-h-0 bg-white">
              <div className="flex items-center justify-between text-xs sm:text-sm bg-slate-50 p-3 rounded-lg border border-slate-300">
                <div className="flex items-center gap-2 text-slate-900 font-extrabold">
                  <MapPin className="w-4 h-4 text-blue-800" />
                  <span>
                    {activeOrder.tableNumber === 'Takeaway'
                      ? 'Bungkus / Takeaway'
                      : `Meja ${activeOrder.tableNumber}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 font-medium">
                  <Clock className="w-4 h-4" />
                  <span>{activeOrder.createdAt} WIB</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-300 text-xs sm:text-sm">
                <span className="text-slate-600 font-semibold">Status Pembayaran</span>
                <span
                  className={`font-black px-2.5 py-0.5 rounded text-xs ${
                    activeOrder.paymentMethod === 'qris'
                      ? 'bg-blue-100 text-blue-900 border border-blue-300'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  {activeOrder.paymentMethod === 'qris'
                    ? 'QRIS BLU (LUNAS)'
                    : 'KASIR SENTRAL (MENUNGGU BAYAR)'}
                </span>
              </div>

              <div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 block mb-2">
                  Nomor Antrean Dapur Tiap Stan
                </span>

                <div className="space-y-2.5">
                  {activeOrder.tenantOrders.map((tOrder) => (
                    <div
                      key={tOrder.tenantId}
                      className="border-2 border-dashed border-blue-300 rounded-lg p-3.5 bg-blue-50/40"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-blue-900" />
                          <span className="text-sm font-extrabold text-slate-900">
                            {tOrder.tenantName}
                          </span>
                        </div>
                        <div className="bg-blue-950 text-white font-black text-sm sm:text-base px-3.5 py-1 rounded-md shadow-xs tracking-wider">
                          {tOrder.queueNumber}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-200">
                        {tOrder.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-xs sm:text-sm"
                          >
                            <span className="text-slate-800 font-medium">
                              {item.quantity}x {item.menuName}
                              {item.notes && (
                                <span className="text-xs text-amber-800 block italic">
                                  ({item.notes})
                                </span>
                              )}
                            </span>
                            <span className="text-slate-900 font-bold">
                              {formatRupiah(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-300 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-700">Total Pembayaran</span>
                <span className="text-lg font-black text-blue-950">
                  {formatRupiah(activeOrder.totalAmount)}
                </span>
              </div>

              <div className="bg-blue-50 border border-blue-200 text-blue-950 p-3 rounded-lg text-xs leading-relaxed">
                💡 <strong>Info Pengambilan:</strong> Silakan sebutkan nomor antrean saat pesanan Anda dipanggil di stan masing-masing.
              </div>
            </div>

            {/* Modal Footer - Fixed at bottom of modal / Always visible */}
            <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-xs transition cursor-pointer"
              >
                Selesai / Pesan Menu Lagi
              </button>
            </div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
