'use client';

import React, { useState, useRef } from 'react';
import { useCart } from '@/context/CartContext';
import { QrCode, Banknote, ShieldCheck, CheckCircle2, X, Store, Loader2, AlertCircle } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';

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
    setCustomerName,
    createOrder,
  } = useCart();

  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'tunai_kasir'>('qris');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nameError, setNameError] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleConfirmOrder = () => {
    if (!customerName.trim()) {
      setNameError('Nama pemesan wajib diisi sebelum memesan.');
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setNameError('');
    setIsSubmitting(true);
    setTimeout(() => {
      createOrder(paymentMethod);
      setIsSubmitting(false);
      onClose();
      onSuccess();
    }, 500);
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
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-blue-950">
                  Pembayaran Terpusat SBC
                </h3>
                <p className="text-xs text-slate-500">
                  Kasir & QRIS Terintegrasi BLU UIN Raden Fatah
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-200 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 min-h-0 bg-white">
              <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-300">
                <div className="mb-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <label
                      htmlFor="checkout-customer-name"
                      className="text-slate-700 font-bold shrink-0"
                    >
                      Nama Pemesan <span className="text-red-600">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="checkout-customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (nameError) setNameError('');
                      }}
                      placeholder="Ketik nama Anda (wajib)"
                      className={`rounded-md px-2.5 py-1.5 text-xs sm:text-sm font-extrabold w-48 text-right focus:outline-none focus:ring-2 transition ${
                        nameError
                          ? 'bg-red-50 border border-red-500 text-red-900 placeholder:text-red-300 focus:ring-red-500/20 focus:border-red-600'
                          : 'bg-white border border-blue-300 text-blue-950 placeholder:text-slate-400 focus:ring-blue-900/20 focus:border-blue-900'
                      }`}
                    />
                  </div>
                  {nameError && (
                    <p className="mt-1.5 text-[11px] font-semibold text-red-600 flex items-center justify-end gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{nameError}</span>
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
                  <span className="text-slate-600 font-medium">Layanan</span>
                  <span className="font-extrabold text-slate-900">
                    {orderType === 'dine-in' ? `Makan di Tempat (Meja ${tableNumber || '01'})` : 'Bungkus (Takeaway)'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-2.5">
                  <span className="text-slate-600 font-medium">Stan Dipesan</span>
                  <div className="flex flex-wrap gap-1 justify-end max-w-[240px]">
                    {tenantGroups.map((g) => (
                      <span
                        key={g.tenantId}
                        className="inline-flex items-center gap-1 bg-white border border-slate-300 px-2 py-0.5 rounded text-xs font-bold text-blue-950"
                      >
                        <Store className="w-3 h-3 text-blue-700" />
                        <span>{g.tenantName}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="pt-2.5 border-t border-slate-300 flex items-center justify-between">
                  <span className="text-xs sm:text-sm font-bold text-slate-800">Total Tagihan</span>
                  <span className="text-lg font-black text-blue-950">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                  Pilih Metode Pembayaran
                </label>

                <div className="space-y-2.5">
                  <div
                    onClick={() => setPaymentMethod('qris')}
                    className={`p-3.5 sm:p-4 rounded-lg border-2 transition cursor-pointer flex items-start gap-3.5 ${paymentMethod === 'qris'
                        ? 'border-blue-900 bg-blue-50/70 shadow-xs'
                        : 'border-slate-300 hover:border-slate-400 bg-white'
                      }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${paymentMethod === 'qris'
                          ? 'bg-blue-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                      <QrCode className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                          QRIS Dinamis SBC Food
                        </span>
                        <span className="text-[11px] font-bold text-blue-900 bg-blue-100 px-2 py-0.5 rounded">
                          BATAS 5 MENIT
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        Scan QRIS di HP dalam 5 menit (Gopay, OVO, Dana, ShopeePay, BCA, BRI, Mandiri).
                      </p>
                    </div>
                  </div>

                  <div
                    onClick={() => setPaymentMethod('tunai_kasir')}
                    className={`p-3.5 sm:p-4 rounded-lg border-2 transition cursor-pointer flex items-start gap-3.5 ${paymentMethod === 'tunai_kasir'
                        ? 'border-blue-900 bg-blue-50/70 shadow-xs'
                        : 'border-slate-300 hover:border-slate-400 bg-white'
                      }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-md flex items-center justify-center shrink-0 ${paymentMethod === 'tunai_kasir'
                          ? 'bg-blue-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                      <Banknote className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                          Bayar Tunai di Kasir Sentral BLU
                        </span>
                        <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                          BATAS 15 MENIT
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                        Waktu lebih lama (15 menit) untuk antre bayar tunai di Loket Kasir Sentral.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {paymentMethod === 'qris' && (
                <div className="bg-blue-950 text-white rounded-lg p-4 text-center shadow-xs border border-blue-800">
                  <div className="inline-flex items-center gap-1.5 text-xs text-blue-300 font-bold mb-2">
                    <ShieldCheck className="w-4 h-4" />
                    <span>NMID: ID10202611SBC01 (UIN RADEN FATAH)</span>
                  </div>

                  <div className="w-36 h-36 mx-auto bg-white rounded-lg p-2.5 flex flex-col items-center justify-center shadow-md">
                    <div className="w-full h-full border border-slate-300 rounded flex flex-col items-center justify-center text-slate-900">
                      <QrCode className="w-20 h-20 text-slate-900" />
                      <span className="text-[8px] font-black uppercase tracking-widest text-slate-500 mt-1">
                        QRIS RESMI SBC
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-blue-200 mt-2.5 leading-relaxed">
                    Setelah klik konfirmasi, selesaikan pembayaran QRIS dalam <strong>5 menit</strong> agar pesanan tidak otomatis dibatalkan.
                  </p>
                </div>
              )}

              {paymentMethod === 'tunai_kasir' && (
                <div className="bg-blue-50 border border-blue-200 text-blue-950 rounded-lg p-3.5 text-xs sm:text-sm leading-relaxed">
                  <p className="font-bold mb-1">Petunjuk Pembayaran Tunai (Batas 15 Menit):</p>
                  <p className="text-xs text-blue-900">
                    Setelah konfirmasi, segera bayar di Kasir Sentral BLU dalam <strong>15 menit</strong> (disediakan waktu lebih lama untuk antre loket). Jika melewati 15 menit belum dibayar, pesanan otomatis dibatalkan.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmOrder}
                className="w-full py-3.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
              </button>
            </div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
