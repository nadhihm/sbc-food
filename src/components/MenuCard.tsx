'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { Plus, Minus, Flame, MessageSquare, Check } from 'lucide-react';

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
      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
        <div>
          {/* Image & Badges */}
          <div className="relative w-full h-40 bg-slate-100 overflow-hidden">
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
            
            {/* Tenant Badge */}
            <div className="absolute top-2.5 left-2.5 bg-black/65 backdrop-blur-md text-white text-[11px] font-medium px-2 py-0.5 rounded-md">
              {item.tenantName}
            </div>

            {/* Popular or Spicy Badge */}
            <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
              {item.isPopular && (
                <span className="bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                  FAVORIT
                </span>
              )}
              {item.spicyLevel && item.spicyLevel > 0 && (
                <span className="bg-rose-500/90 backdrop-blur-xs text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                  <Flame className="w-3 h-3 fill-white" />
                  <span>Lvl {item.spicyLevel}</span>
                </span>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="p-3.5">
            <h3 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1 mb-1">
              {item.name}
            </h3>
            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-2.5">
              {item.description}
            </p>
          </div>
        </div>

        {/* Footer: Price & Add Button */}
        <div className="p-3.5 pt-0 flex items-center justify-between gap-2 border-t border-slate-100 mt-auto">
          <div>
            <span className="text-[10px] text-slate-400 font-medium block">Harga</span>
            <span className="text-sm font-bold text-orange-600">
              {formatRupiah(item.price)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Note Button */}
            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition cursor-pointer"
              title="Tambah Catatan Menu"
            >
              <MessageSquare className="w-3.5 h-3.5" />
            </button>

            {totalQtyInCart === 0 ? (
              <button
                type="button"
                onClick={() => addToCart(item)}
                className="flex items-center gap-1 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow-xs transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            ) : (
              <div className="flex items-center bg-orange-50 border border-orange-200 rounded-xl px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => updateQuantity(item.id, -1)}
                  className="p-1 text-orange-700 hover:bg-orange-100 rounded-md transition cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-bold text-orange-900 px-2 min-w-[20px] text-center">
                  {totalQtyInCart}
                </span>
                <button
                  type="button"
                  onClick={() => addToCart(item)}
                  className="p-1 text-orange-700 hover:bg-orange-100 rounded-md transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Note Modal */}
      {showNoteModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Catatan Khusus
            </h3>
            <p className="text-xs text-slate-500 mb-3">
              Tambahkan preferensi untuk: <span className="font-semibold text-slate-700">{item.name}</span>
            </p>

            <textarea
              rows={3}
              placeholder="Contoh: Sambal dipisah, es sedikit, tidak pakai bawang goreng..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-slate-800 placeholder-slate-400 mb-4 resize-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteModal(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddWithNote}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white rounded-lg cursor-pointer shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan & Tambah</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
