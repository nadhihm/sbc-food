'use client';

import React from 'react';
import { useCart } from '@/context/CartContext';
import { Order } from '@/types';
import { X, ReceiptText, Clock, MapPin, Store, ChevronRight } from 'lucide-react';

interface OrdersHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectOrder: (order: Order) => void;
}

export default function OrdersHistoryModal({
  isOpen,
  onClose,
  onSelectOrder,
}: OrdersHistoryModalProps) {
  const { orders } = useCart();

  if (!isOpen) return null;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-orange-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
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
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* List of Orders */}
        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {orders.length === 0 ? (
            <div className="text-center py-10">
              <ReceiptText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-700">Belum ada pesanan</p>
              <p className="text-[11px] text-slate-400">
                Pesanan yang Anda buat akan muncul di sini.
              </p>
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                onClick={() => {
                  onSelectOrder(ord);
                  onClose();
                }}
                className="bg-white border border-slate-200 hover:border-orange-500 rounded-2xl p-4 shadow-xs hover:shadow-md transition cursor-pointer space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-800">
                    {ord.id}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      ord.paymentStatus === 'lunas'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {ord.paymentStatus === 'lunas' ? 'LUNAS' : 'MENUNGGU BAYAR'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{ord.createdAt}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-orange-600" />
                    <span>
                      {ord.tableNumber === 'Takeaway'
                        ? 'Takeaway'
                        : `Meja ${ord.tableNumber}`}
                    </span>
                  </div>
                </div>

                {/* Stan details & Queues */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {ord.tenantOrders.map((to) => (
                    <span
                      key={to.tenantId}
                      className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      <Store className="w-2.5 h-2.5 text-orange-600" />
                      <span>{to.tenantName}</span>
                      <strong className="text-orange-600 font-mono">
                        ({to.queueNumber})
                      </strong>
                    </span>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900">
                    {formatRupiah(ord.totalAmount)}
                  </span>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-orange-600">
                    <span>Lihat Tiket</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
