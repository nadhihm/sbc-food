'use client';

import React, { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { QrCode, Banknote, ShieldCheck, CheckCircle2, X, Store } from 'lucide-react';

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

  if (!isOpen) return null;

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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Konfirmasi & Pembayaran
            </h3>
            <p className="text-xs text-slate-500">
              Sistem Pembayaran Terpadu Sentra SBC Food
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Order Summary Box */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-500">Pemesan</span>
              <span className="font-bold text-slate-800">{customerName || 'Nadhin'}</span>
            </div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-500">Tipe Layanan</span>
              <span className="font-bold text-slate-800">
                {orderType === 'dine-in' ? `Makan di Tempat (Meja ${tableNumber})` : 'Bungkus (Takeaway)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-500">Stan Terlibat</span>
              <div className="flex flex-wrap gap-1 justify-end max-w-[200px]">
                {tenantGroups.map((g) => (
                  <span
                    key={g.tenantId}
                    className="inline-flex items-center gap-1 bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-700"
                  >
                    <Store className="w-2.5 h-2.5 text-orange-600" />
                    <span>{g.tenantName}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Total Tagihan</span>
              <span className="text-base font-extrabold text-orange-600">
                {formatRupiah(totalPrice)}
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Pilih Metode Pembayaran
            </label>

            <div className="space-y-2.5">
              {/* QRIS Option */}
              <div
                onClick={() => setPaymentMethod('qris')}
                className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3.5 ${
                  paymentMethod === 'qris'
                    ? 'border-orange-600 bg-orange-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    paymentMethod === 'qris'
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      QRIS SBC Food (Otomatis Lunas)
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                      INSTANT
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Scan via BCA, Gopay, OVO, Dana, ShopeePay, atau Livin Mandiri.
                  </p>
                </div>
              </div>

              {/* Cash at Central Cashier Option */}
              <div
                onClick={() => setPaymentMethod('tunai_kasir')}
                className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3.5 ${
                  paymentMethod === 'tunai_kasir'
                    ? 'border-orange-600 bg-orange-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    paymentMethod === 'tunai_kasir'
                      ? 'bg-orange-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      Bayar Tunai di Kasir Sentral BLU
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      Loket 1 & 2
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tunjukkan Kode Pesanan ke kasir sentral untuk bayar tunai / debit.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* QRIS Mock Preview if Selected */}
          {paymentMethod === 'qris' && (
            <div className="bg-slate-900 text-white rounded-2xl p-4 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs text-orange-400 font-semibold mb-2">
                <ShieldCheck className="w-4 h-4" />
                <span>NMID: ID10202611SBC01</span>
              </div>
              
              {/* QR Mockup visual */}
              <div className="w-36 h-36 mx-auto bg-white rounded-xl p-2.5 flex flex-col items-center justify-center relative shadow-inner">
                <div className="w-full h-full border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-900">
                  <QrCode className="w-20 h-20 text-slate-800" />
                  <span className="text-[8px] font-bold uppercase tracking-wider text-slate-500 mt-1">
                    QRIS DINAMIS
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-slate-300 mt-2">
                Klik konfirmasi di bawah untuk memproses dan mendapatkan nomor antrean dapur.
              </p>
            </div>
          )}

          {/* Cash Notice if Selected */}
          {paymentMethod === 'tunai_kasir' && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3.5 text-xs">
              <p className="font-semibold mb-1">Informasi Kasir Sentral:</p>
              <p className="text-[11px] leading-relaxed text-amber-800">
                Pesanan Anda akan masuk ke antrean dapur setelah kasir sentral memverifikasi pembayaran uang tunai Anda.
              </p>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-5 border-t border-slate-100 bg-white">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirmOrder}
            className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-600/30 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <span>Memproses Pesanan...</span>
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
  );
}
