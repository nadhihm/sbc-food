'use client';

import React from 'react';
import Image from 'next/image';
import { useCart } from '@/context/CartContext';
import { X, Trash2, Plus, Minus, ArrowRight, Store, MapPin, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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
        <div className="fixed inset-0 z-50 overflow-hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="w-screen max-w-md bg-white shadow-2xl flex flex-col z-10 border-l border-slate-300"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-md bg-blue-900 text-white flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5 text-blue-100" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Keranjang Pesanan ({totalItems})
                    </h2>
                    <p className="text-xs text-slate-500">Sentra Kuliner SBC UIN RF</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {totalItems > 0 && (
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-xs text-rose-700 hover:text-rose-800 font-bold px-2.5 py-1 rounded-md hover:bg-rose-50 transition cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="px-5 py-3 bg-blue-50/70 border-b border-blue-200 flex items-center justify-between text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-blue-950 font-bold">
                  <MapPin className="w-4 h-4 text-blue-700" />
                  <span>
                    {orderType === 'dine-in' ? `Dine-in (Meja ${tableNumber || '01'})` : 'Bungkus / Takeaway'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-600 font-medium">Pemesan:</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ketik nama Anda"
                    className="bg-white border border-blue-300 rounded-md px-2.5 py-1 text-xs sm:text-sm font-bold text-blue-950 w-32 text-right focus:outline-none focus:ring-1 focus:ring-blue-900"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {totalItems === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 my-auto">
                    <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                      <ShoppingBag className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mb-1">
                      Keranjang Masih Kosong
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-xs mb-5">
                      Silakan pilih menu dari Kantin 3D, Ayam Geprek Mbak&apos;e, atau Stan kuliner lainnya!
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 bg-blue-900 text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-blue-800 transition cursor-pointer shadow-xs"
                    >
                      Pilih Menu Sekarang
                    </button>
                  </div>
                ) : (
                  tenantGroups.map((group) => (
                    <div
                      key={group.tenantId}
                      className="bg-slate-50 border border-slate-300 rounded-lg p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-blue-900" />
                          <span className="text-sm font-extrabold text-blue-950">
                            {group.tenantName}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-blue-900 bg-blue-100 px-2.5 py-0.5 rounded">
                          Subtotal: {formatRupiah(group.subtotal)}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {group.items.map((cartItem, idx) => (
                          <div
                            key={`${cartItem.menuItem.id}-${idx}`}
                            className="flex items-start justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-2xs"
                          >
                            <div className="relative w-14 h-14 rounded-md bg-slate-100 overflow-hidden shrink-0">
                              <Image
                                src={cartItem.menuItem.imageUrl}
                                alt={cartItem.menuItem.name}
                                fill
                                sizes="56px"
                                className="object-cover"
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {cartItem.menuItem.name}
                              </h4>
                              <span className="text-xs sm:text-sm font-black text-blue-950 block">
                                {formatRupiah(cartItem.menuItem.price)}
                              </span>
                              {cartItem.notes && (
                                <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 mt-1 inline-block">
                                  📝 {cartItem.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  cartItem.quantity === 1
                                    ? removeFromCart(cartItem.menuItem.id)
                                    : updateQuantity(cartItem.menuItem.id, -1)
                                }
                                className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                              >
                                {cartItem.quantity === 1 ? (
                                  <Trash2 className="w-4 h-4 text-rose-600" />
                                ) : (
                                  <Minus className="w-4 h-4" />
                                )}
                              </button>
                              <span className="text-xs sm:text-sm font-extrabold text-slate-900 w-6 text-center">
                                {cartItem.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(cartItem.menuItem.id, 1)}
                                className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {totalItems > 0 && (
                <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-slate-300 bg-white space-y-3">
                  <div className="flex items-center justify-between text-xs sm:text-sm text-slate-600 font-medium">
                    <span>Stan Kuliner Dipesan</span>
                    <span className="font-extrabold text-blue-950">
                      {tenantGroups.length} Stan
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] sm:text-xs text-slate-500 font-bold block uppercase tracking-wider">
                        Total Tagihan
                      </span>
                      <span className="text-lg sm:text-xl font-black text-blue-950 whitespace-nowrap">
                        {formatRupiah(totalPrice)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onProceedCheckout();
                      }}
                      className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-3 sm:py-3.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-sm transition cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <span>Lanjut Checkout</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}
