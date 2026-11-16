'use client';

import React from 'react';
import Image from 'next/image';
import { useCart } from '@/context/CartContext';
import { X, Trash2, Plus, Minus, ArrowRight, Store, MapPin, ShoppingBag } from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onProceedCheckout: () => void;
}

export default function CartDrawer({
  isOpen,
  onClose,
  onProceedCheckout,
}: CartDrawerProps) {
  const {
    cart,
    tenantGroups,
    totalItems,
    totalPrice,
    updateQuantity,
    removeFromCart,
    clearCart,
    tableNumber,
    orderType,
    customerName,
    setCustomerName,
  } = useCart();

  if (!isOpen) return null;

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-orange-600" />
              <h2 className="text-base font-bold text-slate-900">
                Keranjang Pesanan ({totalItems})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {totalItems > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs text-rose-600 hover:text-rose-700 font-medium px-2 py-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                >
                  Kosongkan
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Dine-in & Customer Details Bar */}
          <div className="px-5 py-3 bg-orange-50/70 border-b border-orange-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <MapPin className="w-4 h-4 text-orange-600" />
              <span className="font-semibold">
                {orderType === 'dine-in' ? `Dine-in (Meja ${tableNumber})` : 'Bungkus / Takeaway'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <label htmlFor="customer-name-input" className="text-slate-500 font-medium">Pemesan:</label>
              <input
                id="customer-name-input"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama Anda"
                className="bg-white border border-orange-200 rounded-md px-2 py-0.5 text-xs font-semibold text-slate-800 w-24 text-right focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Items List (Grouped by Tenant) */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {totalItems === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="text-sm font-bold text-slate-800 mb-1">
                  Keranjang masih kosong
                </h3>
                <p className="text-xs text-slate-500 max-w-xs mb-4">
                  Yuk jelajahi menu lezat dari berbagai stan kuliner di SBC Foodcourt!
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-orange-600 text-white text-xs font-semibold rounded-xl hover:bg-orange-700 transition cursor-pointer"
                >
                  Lihat Menu Sekarang
                </button>
              </div>
            ) : (
              tenantGroups.map((group) => (
                <div
                  key={group.tenantId}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-xs"
                >
                  {/* Tenant Header */}
                  <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200/80">
                    <div className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-bold text-slate-800">
                        {group.tenantName}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Subtotal: {formatRupiah(group.subtotal)}
                    </span>
                  </div>

                  {/* Group Items */}
                  <div className="space-y-3">
                    {group.items.map((cartItem, idx) => (
                      <div
                        key={`${cartItem.menuItem.id}-${idx}`}
                        className="flex items-start justify-between gap-3 bg-white p-2.5 rounded-xl border border-slate-100"
                      >
                        <div className="relative w-12 h-12 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                          <Image
                            src={cartItem.menuItem.imageUrl}
                            alt={cartItem.menuItem.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-bold text-slate-800 truncate">
                            {cartItem.menuItem.name}
                          </h4>
                          <span className="text-xs font-semibold text-orange-600 block">
                            {formatRupiah(cartItem.menuItem.price)}
                          </span>
                          {cartItem.notes && (
                            <p className="text-[10px] text-amber-700 bg-amber-50 rounded px-1.5 py-0.5 mt-1 inline-block">
                              📝 {cartItem.notes}
                            </p>
                          )}
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              cartItem.quantity === 1
                                ? removeFromCart(cartItem.menuItem.id)
                                : updateQuantity(cartItem.menuItem.id, -1)
                            }
                            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                          >
                            {cartItem.quantity === 1 ? (
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                            ) : (
                              <Minus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <span className="text-xs font-bold text-slate-800 w-5 text-center">
                            {cartItem.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cartItem.menuItem.id, 1)}
                            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Subtotal & Checkout */}
          {totalItems > 0 && (
            <div className="p-5 border-t border-slate-200 bg-white space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Jumlah Stan Dipesan</span>
                <span className="font-semibold text-slate-800">
                  {tenantGroups.length} Stan Kuliner
                </span>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 block">Total Pembayaran</span>
                  <span className="text-lg font-bold text-slate-900">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onProceedCheckout();
                  }}
                  className="flex items-center gap-2 px-5 py-3 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-md shadow-orange-600/25 transition cursor-pointer"
                >
                  <span>Lanjut Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
