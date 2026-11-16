'use client';

import React from 'react';
import { useCart } from '@/context/CartContext';
import { CheckCircle2, Clock, Store, X, MapPin } from 'lucide-react';

interface OrderReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function OrderReceiptModal({
  isOpen,
  onClose,
}: OrderReceiptModalProps) {
  const { activeOrder } = useCart();

  if (!isOpen || !activeOrder) return null;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
        {/* Success Header */}
        <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 text-center relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rincian tiket"
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 bg-white rounded-full flex items-center justify-center mx-auto mb-3 text-emerald-600 shadow-md">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h3 className="text-lg font-bold text-white mb-0.5">
            Pesanan Berhasil Dibuat!
          </h3>
          <p className="text-xs text-emerald-100 font-mono tracking-wider">
            ID: {activeOrder.id}
          </p>
        </div>

        {/* Receipt Content */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Order Meta */}
          <div className="flex items-center justify-between text-xs bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="w-4 h-4 text-orange-600" />
              <span className="font-semibold">
                {activeOrder.tableNumber === 'Takeaway'
                  ? 'Bungkus / Takeaway'
                  : `Meja ${activeOrder.tableNumber}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              <span>{activeOrder.createdAt} WIB</span>
            </div>
          </div>

          {/* Payment Status Badge */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-slate-600 font-medium">Metode Pembayaran</span>
            <span
              className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                activeOrder.paymentMethod === 'qris'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {activeOrder.paymentMethod === 'qris'
                ? 'QRIS (Lunas)'
                : 'Tunai di Kasir Sentral (Pending)'}
            </span>
          </div>

          {/* Individual Tenant Queue Tickets */}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
              Tiket Antrean Dapur Stan
            </span>

            <div className="space-y-3">
              {activeOrder.tenantOrders.map((tOrder) => (
                <div
                  key={tOrder.tenantId}
                  className="border-2 border-dashed border-slate-200 rounded-2xl p-3.5 bg-slate-50/50"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <Store className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-bold text-slate-800">
                        {tOrder.tenantName}
                      </span>
                    </div>
                    {/* Big Queue Number */}
                    <div className="bg-orange-600 text-white font-extrabold text-sm px-2.5 py-0.5 rounded-lg shadow-xs tracking-wider">
                      {tOrder.queueNumber}
                    </div>
                  </div>

                  {/* Items for this tenant */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-200/80">
                    {tOrder.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-700">
                          {item.quantity}x {item.menuName}
                          {item.notes && (
                            <span className="text-[10px] text-amber-700 block italic">
                              ({item.notes})
                            </span>
                          )}
                        </span>
                        <span className="text-slate-500 font-medium">
                          {formatRupiah(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Total */}
          <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Total Pembayaran</span>
            <span className="text-base font-extrabold text-slate-900">
              {formatRupiah(activeOrder.totalAmount)}
            </span>
          </div>

          <div className="bg-blue-50 border border-blue-200 text-blue-900 p-3 rounded-xl text-[11px] leading-relaxed">
            💡 <strong>Info Pengambilan:</strong> Silakan perhatikan layar monitor dapur stan atau sebutkan nomor antrean saat pesanan Anda dipanggil.
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer"
          >
            Selesai / Pesan Lagi
          </button>
        </div>
      </div>
    </div>
  );
}
