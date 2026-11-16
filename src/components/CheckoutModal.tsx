'use client';

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { QrCode, Banknote, ShieldCheck, CheckCircle2, X, Store, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  onSuccess,
}: CheckoutModalProps) {
  const {
    totalPrice,
    tenantGroups,
    tableNumber,
    orderType,
    customerName,
    createOrder,
  } = useCart();

  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'tunai_kasir'>('qris');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleConfirmOrder = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      createOrder(paymentMethod);
      setIsSubmitting(false);
      onClose();
      onSuccess();
    }, 600);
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
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 z-10"
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/90">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Pembayaran Terpusat SBC
                </h3>
                <p className="text-xs text-slate-500">
                  Kasir & QRIS Terintegrasi BLU UIN Raden Fatah
                </p>
              </div>
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </motion.button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/90">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 font-medium">Pemesan</span>
                  <span className="font-bold text-slate-900">{customerName || 'Nadhin'}</span>
                </div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 font-medium">Layanan</span>
                  <span className="font-bold text-slate-900">
                    {orderType === 'dine-in' ? `Makan di Tempat (Meja ${tableNumber})` : 'Bungkus (Takeaway)'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 font-medium">Stan Dipesan</span>
                  <div className="flex flex-wrap gap-1 justify-end max-w-[210px]">
                    {tenantGroups.map((g) => (
                      <span
                        key={g.tenantId}
                        className="inline-flex items-center gap-1 bg-white border border-slate-200 px-2 py-0.5 rounded-md text-[10px] font-bold text-slate-700"
                      >
                        <Store className="w-2.5 h-2.5 text-orange-600" />
                        <span>{g.tenantName}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Total Tagihan</span>
                  <span className="text-base font-black text-orange-600">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Metode Pembayaran Terpusat
                </label>

                <div className="space-y-2.5">
                  <motion.div
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setPaymentMethod('qris')}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3.5 ${
                      paymentMethod === 'qris'
                        ? 'border-orange-600 bg-orange-50/60 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        paymentMethod === 'qris'
                          ? 'bg-orange-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          QRIS SBC Food (Lunas Otomatis)
                        </span>
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                          INSTAN
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        BCA, Mandiri, BRI, Gopay, OVO, ShopeePay, Dana.
                      </p>
                    </div>
                  </motion.div>

                  <motion.div
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setPaymentMethod('tunai_kasir')}
                    className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3.5 ${
                      paymentMethod === 'tunai_kasir'
                        ? 'border-orange-600 bg-orange-50/60 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        paymentMethod === 'tunai_kasir'
                          ? 'bg-orange-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-900">
                          Bayar Tunai di Kasir Sentral BLU
                        </span>
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                          LOKET 1 & 2
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                        Tunjukkan kode pesanan ke kasir sentral untuk bayar tunai.
                      </p>
                    </div>
                  </motion.div>
                </div>
              </div>

              {paymentMethod === 'qris' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-slate-900 text-white rounded-2xl p-4 text-center shadow-inner"
                >
                  <div className="inline-flex items-center gap-1.5 text-xs text-orange-400 font-bold mb-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>NMID: ID10202611SBC01</span>
                  </div>

                  <div className="w-36 h-36 mx-auto bg-white rounded-2xl p-2.5 flex flex-col items-center justify-center relative shadow-lg">
                    <div className="w-full h-full border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center text-slate-900">
                      <QrCode className="w-20 h-20 text-slate-800" />
                      <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 mt-1">
                        QRIS DINAMIS
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300 mt-2.5">
                    Klik konfirmasi di bawah untuk memproses dan menerbitkan tiket antrean tiap stan.
                  </p>
                </motion.div>
              )}

              {paymentMethod === 'tunai_kasir' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3.5 text-xs leading-relaxed"
                >
                  <p className="font-bold mb-1">Informasi Kasir Sentral:</p>
                  <p className="text-[11px] text-amber-800">
                    Setelah konfirmasi, tunjukkan nomor pesanan ke Kasir BLU di loket sentral agar pesanan segera diteruskan ke dapur stan.
                  </p>
                </motion.div>
              )}
            </div>

            <div className="p-5 border-t border-slate-100 bg-white">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmOrder}
                className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-600/30 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses Pesanan Anda...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Konfirmasi & Buat Pesanan ({formatRupiah(totalPrice)})</span>
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
