'use client';

import React, { useEffect, useState } from 'react';
import {
  useCart,
  getOrderDeadlineMs,
  formatCountdownMs,
} from '@/context/CartContext';
import { Order } from '@/types';
import { X, ReceiptText, Clock, MapPin, Store, ChevronRight, Star } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

interface OrdersHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectOrder: (order: Order) => void;
  onOpenReview?: (order: Order) => void;
}

export default function OrdersHistoryModal({
  isOpen,
  onClose,
  onSelectOrder,
  onOpenReview,
}: OrdersHistoryModalProps) {
  const { orders } = useCart();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isOpen]);

  if (!isOpen) return null;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          onClick={onClose}
        />

        <div className="relative bg-white rounded-lg max-w-lg w-full shadow-2xl overflow-hidden border border-slate-300 flex flex-col max-h-[88dvh] z-10">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2.5">
              <ReceiptText className="w-5 h-5 text-blue-900" />
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-blue-950">
                  Riwayat Pesanan Anda
                </h3>
                <p className="text-xs text-slate-500">
                  {orders.length} transaksi tercatat di sesi ini
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-3.5 flex-1">
            {orders.length === 0 ? (
              <div className="text-center py-10">
                <ReceiptText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">Belum ada pesanan</p>
                <p className="text-xs text-slate-400">
                  Pesanan yang Anda buat akan muncul di sini.
                </p>
              </div>
            ) : (
              orders.map((ord) => {
                const remainingMs = Math.max(0, getOrderDeadlineMs(ord) - nowMs);
                const isCancelled =
                  ord.paymentStatus === 'dibatalkan' ||
                  (ord.paymentStatus === 'menunggu_pembayaran' && remainingMs <= 0);
                const isPaid = ord.paymentStatus === 'lunas';

                return (
                <div
                  key={ord.id}
                  onClick={() => {
                    onSelectOrder(ord);
                    onClose();
                  }}
                  className="bg-white border border-slate-300 hover:border-blue-900 rounded-lg p-4 shadow-2xs hover:shadow-sm transition cursor-pointer space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-mono font-black text-slate-900">
                      {ord.id}
                    </span>
                    <span
                      className={`text-xs font-black px-2.5 py-0.5 rounded ${
                        isCancelled
                          ? 'bg-red-100 text-red-700 border border-red-200'
                          : isPaid
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            : 'bg-amber-100 text-amber-900 border border-amber-200'
                      }`}
                    >
                      {isCancelled
                        ? 'DIBATALKAN'
                        : isPaid
                          ? 'LUNAS'
                          : `MENUNGGU (${formatCountdownMs(remainingMs)})`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>{ord.createdAt} WIB</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-blue-700" />
                      <span>
                        {ord.tableNumber === 'Takeaway'
                          ? 'Takeaway'
                          : `Meja ${ord.tableNumber}`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ord.tenantOrders.map((to) => (
                      <span
                        key={to.tenantId}
                        className="inline-flex items-center gap-1 bg-slate-50 border border-slate-300 rounded px-2.5 py-1 text-xs font-bold text-slate-800"
                      >
                        <Store className="w-3.5 h-3.5 text-blue-700" />
                        <span>{to.tenantName}</span>
                        <strong className="text-blue-900">
                          ({ord.tableNumber === 'Takeaway'
                            ? 'Bungkus'
                            : `Meja ${ord.tableNumber}`})
                        </strong>
                      </span>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-slate-900">
                      {formatRupiah(ord.totalAmount)}
                    </span>
                    <div className="flex items-center gap-2">
                      {isPaid && onOpenReview && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClose();
                            onOpenReview(ord);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                        >
                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                          <span>Beri Ulasan</span>
                        </button>
                      )}
                      <div className="flex items-center gap-1 text-xs font-bold text-blue-900">
                        <span>Lihat Tiket</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AnimatePresence>
  );
}
