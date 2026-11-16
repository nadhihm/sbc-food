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
            transition={{ duration: 0.25 }}
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onClose}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className="w-screen max-w-md bg-white shadow-2xl flex flex-col z-10"
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/90">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Keranjang Pesanan ({totalItems})
                    </h2>
                    <p className="text-[11px] text-slate-500">Sentra Kuliner SBC Food</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {totalItems > 0 && (
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-xs text-rose-600 hover:text-rose-700 font-semibold px-2 py-1 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </motion.button>
                </div>
              </div>

              <div className="px-5 py-3 bg-orange-50/70 border-b border-orange-100 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-slate-700 font-semibold">
                  <MapPin className="w-4 h-4 text-orange-600" />
                  <span>
                    {orderType === 'dine-in' ? `Dine-in (Meja ${tableNumber})` : 'Bungkus / Takeaway'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500 font-medium">Pemesan:</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama Anda"
                    className="bg-white border border-orange-200 rounded-lg px-2 py-0.5 text-xs font-bold text-slate-800 w-24 text-right focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {totalItems === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 my-auto">
                    <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                      <ShoppingBag className="w-8 h-8" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 mb-1">
                      Keranjang masih kosong
                    </h3>
                    <p className="text-xs text-slate-500 max-w-xs mb-4">
                      Silakan pilih menu favorit dari Kantin 3D, Pempek Cek Ayu, atau Stan lainnya!
                    </p>
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 bg-orange-600 text-white text-xs font-bold rounded-xl hover:bg-orange-700 shadow-sm shadow-orange-600/30 transition cursor-pointer"
                    >
                      Pilih Menu Sekarang
                    </motion.button>
                  </div>
                ) : (
                  tenantGroups.map((group) => (
                    <motion.div
                      layout
                      key={group.tenantId}
                      className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 shadow-xs"
                    >
                      <div className="flex items-center justify-between pb-2 mb-3 border-b border-slate-200/80">
                        <div className="flex items-center gap-2">
                          <Store className="w-4 h-4 text-orange-600" />
                          <span className="text-xs font-extrabold text-slate-900">
                            {group.tenantName}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-orange-700 bg-orange-100/70 px-2 py-0.5 rounded-md">
                          Subtotal: {formatRupiah(group.subtotal)}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {group.items.map((cartItem, idx) => (
                          <div
                            key={`${cartItem.menuItem.id}-${idx}`}
                            className="flex items-start justify-between gap-3 bg-white p-3 rounded-xl border border-slate-100 shadow-2xs"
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
                              <h4 className="text-xs font-bold text-slate-900 truncate">
                                {cartItem.menuItem.name}
                              </h4>
                              <span className="text-xs font-bold text-orange-600 block">
                                {formatRupiah(cartItem.menuItem.price)}
                              </span>
                              {cartItem.notes && (
                                <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200/60 rounded px-1.5 py-0.5 mt-1 inline-block">
                                  📝 {cartItem.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                type="button"
                                onClick={() =>
                                  cartItem.quantity === 1
                                    ? removeFromCart(cartItem.menuItem.id)
                                    : updateQuantity(cartItem.menuItem.id, -1)
                                }
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                              >
                                {cartItem.quantity === 1 ? (
                                  <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                ) : (
                                  <Minus className="w-3.5 h-3.5" />
                                )}
                              </motion.button>
                              <span className="text-xs font-bold text-slate-800 w-5 text-center">
                                {cartItem.quantity}
                              </span>
                              <motion.button
                                whileTap={{ scale: 0.85 }}
                                type="button"
                                onClick={() => updateQuantity(cartItem.menuItem.id, 1)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </motion.button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  ))
                )}
              </div>

              {totalItems > 0 && (
                <div className="p-5 border-t border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                    <span>Stan Kuliner Dipesan</span>
                    <span className="font-bold text-slate-800">
                      {tenantGroups.length} Stan
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-400 font-semibold block uppercase tracking-wider">
                        Total Tagihan
                      </span>
                      <span className="text-lg font-black text-slate-900">
                        {formatRupiah(totalPrice)}
                      </span>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => {
                        onClose();
                        onProceedCheckout();
                      }}
                      className="flex items-center gap-2 px-5 py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-orange-600/30 transition cursor-pointer"
                    >
                      <span>Lanjut Checkout</span>
                      <ArrowRight className="w-4 h-4" />
                    </motion.button>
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
