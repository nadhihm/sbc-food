'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { Plus, Minus, Flame, MessageSquare, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface MenuCardProps {
  item: MenuItem;
}

export default function MenuCard({ item }: MenuCardProps) {
  const { cart, addToCart, updateQuantity } = useCart();
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [note, setNote] = useState('');

  const cartEntries = cart.filter((ci) => ci.menuItem.id === item.id);
  const totalQtyInCart = cartEntries.reduce((acc, ci) => acc + ci.quantity, 0);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleAddWithNote = () => {
    addToCart(item, note.trim());
    setNote('');
    setShowNoteModal(false);
  };

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        whileHover={{ y: -4 }}
        className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between group"
      >
        <div>
          <div className="relative w-full h-44 bg-slate-100 overflow-hidden">
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover group-hover:scale-105 transition-transform duration-500"
            />

            <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg">
              {item.tenantName}
            </div>

            <div className="absolute top-3 right-3 flex flex-col gap-1 items-end">
              {item.isPopular && (
                <span className="bg-amber-500 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-lg shadow-sm">
                  FAVORIT
                </span>
              )}
              {item.spicyLevel && item.spicyLevel > 0 && (
                <span className="bg-rose-600/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-xs">
                  <Flame className="w-3 h-3 fill-white" />
                  <span>Lvl {item.spicyLevel}</span>
                </span>
              )}
            </div>
          </div>

          <div className="p-4">
            <h3 className="font-extrabold text-slate-900 text-sm leading-snug line-clamp-1 mb-1 group-hover:text-orange-600 transition-colors">
              {item.name}
            </h3>
            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-3">
              {item.description}
            </p>
          </div>
        </div>

        <div className="p-4 pt-0 flex items-center justify-between gap-2 border-t border-slate-100/80 mt-auto">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
              Harga
            </span>
            <span className="text-sm font-extrabold text-orange-600">
              {formatRupiah(item.price)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={() => setShowNoteModal(true)}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition cursor-pointer"
              title="Tambah Catatan"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </motion.button>

            {totalQtyInCart === 0 ? (
              <motion.button
                whileTap={{ scale: 0.93 }}
                type="button"
                onClick={() => addToCart(item)}
                className="flex items-center gap-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm shadow-orange-600/30 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </motion.button>
            ) : (
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                className="flex items-center bg-orange-50 border border-orange-200 rounded-xl px-1.5 py-1"
              >
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  type="button"
                  onClick={() => updateQuantity(item.id, -1)}
                  className="p-1 text-orange-700 hover:bg-orange-200/60 rounded-lg transition cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </motion.button>
                <span className="text-xs font-extrabold text-orange-900 px-2 min-w-[24px] text-center">
                  {totalQtyInCart}
                </span>
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  type="button"
                  onClick={() => addToCart(item)}
                  className="p-1 text-orange-700 hover:bg-orange-200/60 rounded-lg transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </motion.button>
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {showNoteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setShowNoteModal(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-100 z-10"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Catatan Menu
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-slate-500 mb-3">
                Tambahkan catatan khusus untuk: <strong className="text-slate-800">{item.name}</strong>
              </p>

              <textarea
                rows={3}
                placeholder="Contoh: Sambal dipisah, es sedikit, tidak pakai bawang..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-slate-800 placeholder-slate-400 mb-4 resize-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={handleAddWithNote}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-orange-600 hover:bg-orange-700 text-white rounded-xl cursor-pointer shadow-sm shadow-orange-600/30"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan & Tambah</span>
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
