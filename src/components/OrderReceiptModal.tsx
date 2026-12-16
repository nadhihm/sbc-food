'use client';

import React, { useEffect, useState } from 'react';
import {
  useCart,
  getOrderDeadlineMs,
  formatCountdownMs,
} from '@/context/CartContext';
import {
  CheckCircle2,
  Clock,
  Store,
  X,
  MapPin,
  GraduationCap,
  QrCode,
  ShieldCheck,
  AlertCircle,
  XCircle,
  Star,
} from 'lucide-react';
import { Order } from '@/types';
import { AnimatePresence } from 'framer-motion';

interface OrderReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReview?: (order: Order) => void;
}

export default function OrderReceiptModal({
  isOpen,
  onClose,
  onOpenReview,
}: OrderReceiptModalProps) {
  const { activeOrder, confirmOrderPayment, cancelOrder } = useCart();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen || !activeOrder || activeOrder.paymentStatus !== 'menunggu_pembayaran') {
      return;
    }
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, activeOrder]);

  if (!activeOrder) return null;

  const deadlineMs = getOrderDeadlineMs(activeOrder);
  const remainingMs = Math.max(0, deadlineMs - nowMs);
  const isExpiredNow =
    activeOrder.paymentStatus === 'menunggu_pembayaran' && remainingMs <= 0;
  const isCancelled = activeOrder.paymentStatus === 'dibatalkan' || isExpiredNow;
  const isPaid = activeOrder.paymentStatus === 'lunas';
  const isPending = activeOrder.paymentStatus === 'menunggu_pembayaran' && !isExpiredNow;
  const isUrgent = isPending && remainingMs < 2 * 60 * 1000;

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
            {/* Modal Header */}
            <div
              className={`text-white p-4 sm:p-5 text-center relative border-b shrink-0 ${
                isCancelled
                  ? 'bg-gradient-to-br from-rose-950 via-red-900 to-rose-950 border-red-800'
                  : 'bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-950 border-blue-800'
              }`}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup rincian tiket"
                className="absolute top-3.5 right-3.5 p-1.5 rounded-md bg-black/25 hover:bg-rose-700 text-white transition cursor-pointer border border-white/20"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/15 border border-white/20 text-[11px] font-bold text-blue-100 mb-2">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>SENTRA SBC BLU UIN RADEN FATAH</span>
              </div>

              <div
                className={`w-11 h-11 rounded-lg flex items-center justify-center mx-auto mb-2 text-white shadow-sm ${
                  isCancelled
                    ? 'bg-red-600'
                    : isPaid
                      ? 'bg-emerald-600'
                      : 'bg-amber-500'
                }`}
              >
                {isCancelled ? (
                  <XCircle className="w-6 h-6" />
                ) : isPaid ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <Clock className="w-6 h-6" />
                )}
              </div>

              <h3 className="text-lg sm:text-xl font-black text-white mb-0.5">
                {isCancelled
                  ? 'Pesanan Dibatalkan'
                  : isPaid
                    ? 'Pembayaran Lunas!'
                    : 'Menunggu Pembayaran'}
              </h3>
              <p className="text-xs text-blue-100 font-mono tracking-wider font-bold">
                {activeOrder.id} • {activeOrder.customerName}
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1 min-h-0 bg-white">
              {/* Countdown / Cancelled Banner */}
              {isPending && (
                <div
                  className={`p-3.5 rounded-lg border-2 flex items-center justify-between gap-3 ${
                    isUrgent
                      ? 'bg-red-50 border-red-400 text-red-900'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <div>
                    <span className="text-xs font-extrabold block">
                      {activeOrder.paymentMethod === 'qris'
                        ? 'Batas Waktu Bayar QRIS (5 Menit)'
                        : 'Batas Waktu Bayar Kasir Tunai (15 Menit)'}
                    </span>
                    <span className="text-[11px] opacity-85">
                      {activeOrder.paymentMethod === 'qris'
                        ? 'Otomatis batal jika tidak dibayar sebelum waktu habis.'
                        : 'Waktu ekstra untuk antre di loket kasir sentral.'}
                    </span>
                  </div>
                  <div
                    className={`px-3 py-1.5 rounded-md font-mono font-black text-base shrink-0 ${
                      isUrgent
                        ? 'bg-red-600 text-white'
                        : 'bg-amber-900 text-white'
                    }`}
                  >
                    {formatCountdownMs(remainingMs)}
                  </div>
                </div>
              )}

              {isCancelled && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-300 text-red-800 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>
                      {activeOrder.cancelReason === 'manual'
                        ? 'Pesanan ini telah dibatalkan.'
                        : 'Waktu pembayaran telah habis — Pesanan otomatis dibatalkan.'}
                    </span>
                  </div>
                  <p className="text-[11px] text-red-700 leading-relaxed">
                    Jika masih ingin membeli menu ini, silakan tutup halaman ini dan buat pesanan baru dari menu utama.
                  </p>
                </div>
              )}

              {/* QRIS Payment Card if still waiting */}
              {isPending && activeOrder.paymentMethod === 'qris' && (
                <div className="bg-blue-950 text-white rounded-lg p-4 text-center border border-blue-800 space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs text-blue-300 font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>SCAN QRIS BLU UIN RADEN FATAH</span>
                  </div>

                  <div className="w-36 h-36 mx-auto bg-white rounded-lg p-2.5 flex flex-col items-center justify-center shadow-md">
                    <div className="w-full h-full border border-slate-300 rounded flex flex-col items-center justify-center text-slate-900">
                      <QrCode className="w-20 h-20 text-slate-900" />
                      <span className="text-[8px] font-black uppercase tracking-widest text-slate-500 mt-1">
                        QRIS {formatRupiah(activeOrder.totalAmount)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => confirmOrderPayment(activeOrder.id)}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-lg shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Saya Sudah Bayar QRIS (Konfirmasi Lunas)</span>
                  </button>
                </div>
              )}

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
                    isCancelled
                      ? 'bg-red-100 text-red-700 border border-red-300'
                      : isPaid
                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  {isCancelled
                    ? 'DIBATALKAN'
                    : isPaid
                      ? activeOrder.paymentMethod === 'qris'
                        ? 'QRIS BLU (LUNAS)'
                        : 'TUNAI KASIR (LUNAS)'
                      : activeOrder.paymentMethod === 'qris'
                        ? 'QRIS (MENUNGGU BAYAR)'
                        : 'KASIR SENTRAL (MENUNGGU BAYAR)'}
                </span>
              </div>

              <div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700 block mb-2">
                  Rincian Pesanan Tiap Stan
                </span>

                <div className="space-y-2.5">
                  {activeOrder.tenantOrders.map((tOrder) => (
                    <div
                      key={tOrder.tenantId}
                      className={`border-2 border-dashed rounded-lg p-3.5 ${
                        isCancelled
                          ? 'border-slate-300 bg-slate-100 opacity-70'
                          : 'border-blue-300 bg-blue-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-blue-900" />
                          <span className="text-sm font-extrabold text-slate-900">
                            {tOrder.tenantName}
                          </span>
                        </div>
                        <div
                          className={`font-black text-sm sm:text-base px-3.5 py-1 rounded-md shadow-xs tracking-wider ${
                            isCancelled
                              ? 'bg-slate-400 text-white line-through'
                              : 'bg-blue-950 text-white'
                          }`}
                        >
                          {activeOrder.tableNumber === 'Takeaway'
                            ? 'Bungkus'
                            : `Meja ${activeOrder.tableNumber}`}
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

              {!isCancelled && (
                <div className="bg-blue-50 border border-blue-200 text-blue-950 p-3 rounded-lg text-xs leading-relaxed">
                  💡 <strong>Info Pengambilan:</strong>{' '}
                  {isPending
                    ? 'Pesanan baru mulai dimasak oleh dapur stan setelah pembayaran berstatus LUNAS.'
                    : 'Silakan sebutkan nama pemesan atau nomor meja saat pesanan Anda dipanggil di stan.'}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50 shrink-0 space-y-2">
              {isPending && (
                <button
                  type="button"
                  onClick={() => cancelOrder(activeOrder.id, 'manual')}
                  className="w-full py-2.5 bg-white hover:bg-red-50 text-red-700 border border-red-300 font-bold text-xs rounded-lg transition cursor-pointer"
                >
                  Batalkan Pesanan Ini
                </button>
              )}
              {isPaid && onOpenReview && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReview(activeOrder);
                  }}
                  className="w-full py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-extrabold text-xs sm:text-sm rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  <span>Beri Ulasan Menu &amp; Kedai</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-xs transition cursor-pointer"
              >
                {isCancelled ? 'Pesan Menu Baru' : 'Selesai / Kembali ke Menu'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
