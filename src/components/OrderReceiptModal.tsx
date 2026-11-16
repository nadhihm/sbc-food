'use client';

import React from 'react';
import { useCart } from '@/context/CartContext';
import { CheckCircle2, Clock, Store, X, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 z-10"
          >
            <div className="bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-700 text-white p-6 text-center relative">
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={onClose}
                aria-label="Tutup rincian tiket"
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </motion.button>

              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.15 }}
                className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center mx-auto mb-3 text-emerald-600 shadow-lg"
              >
                <CheckCircle2 className="w-8 h-8" />
              </motion.div>

              <h3 className="text-lg font-extrabold text-white mb-0.5">
                Pesanan Berhasil Dibuat!
              </h3>
              <p className="text-xs text-emerald-100 font-mono tracking-wider font-bold">
                {activeOrder.id}
              </p>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2 text-slate-800 font-bold">
                  <MapPin className="w-4 h-4 text-orange-600" />
                  <span>
                    {activeOrder.tableNumber === 'Takeaway'
                      ? 'Bungkus / Takeaway'
                      : `Meja ${activeOrder.tableNumber}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{activeOrder.createdAt} WIB</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span className="text-slate-600 font-medium">Status Pembayaran</span>
                <span
                  className={`font-extrabold px-2.5 py-0.5 rounded-md text-[11px] ${
                    activeOrder.paymentMethod === 'qris'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {activeOrder.paymentMethod === 'qris'
                    ? 'QRIS (LUNAS)'
                    : 'KASIR SENTRAL (MENUNGGU BAYAR)'}
                </span>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                  Nomor Antrean Dapur Tiap Stan
                </span>

                <div className="space-y-3">
                  {activeOrder.tenantOrders.map((tOrder) => (
                    <div
                      key={tOrder.tenantId}
                      className="border-2 border-dashed border-slate-300 rounded-2xl p-3.5 bg-slate-50/70"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-orange-600" />
                          <span className="text-xs font-bold text-slate-900">
                            {tOrder.tenantName}
                          </span>
                        </div>
                        <div className="bg-orange-600 text-white font-black text-sm px-3 py-1 rounded-xl shadow-xs tracking-wider">
                          {tOrder.queueNumber}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-200">
                        {tOrder.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="text-slate-700 font-medium">
                              {item.quantity}x {item.menuName}
                              {item.notes && (
                                <span className="text-[10px] text-amber-800 block italic">
                                  ({item.notes})
                                </span>
                              )}
                            </span>
                            <span className="text-slate-500 font-bold">
                              {formatRupiah(item.price * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Total Pembayaran</span>
                <span className="text-base font-black text-slate-900">
                  {formatRupiah(activeOrder.totalAmount)}
                </span>
              </div>

              <div className="bg-blue-50 border border-blue-200/80 text-blue-900 p-3 rounded-2xl text-[11px] leading-relaxed">
                💡 <strong>Info Pengambilan:</strong> Nomor antrean di atas berlaku di masing-masing stan. Mohon perhatikan display stan saat pesanan dipanggil.
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-white">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={onClose}
                className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
              >
                Selesai / Pesan Lagi
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
