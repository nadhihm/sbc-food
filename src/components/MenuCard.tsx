'use client';

import React, { useState, useMemo } from 'react';
import Image from 'next/image';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment } from '@/lib/sentiment';
import StarRating from '@/components/StarRating';
import { Plus, Minus, Flame, MessageSquare, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface MenuCardProps {
  item: MenuItem;
  onOpenReviews?: (item: MenuItem) => void;
}

export default function MenuCard({ item, onOpenReviews }: MenuCardProps) {
  const { cart, addToCart, updateQuantity, isTenantOpen, isMenuAvailable, reviews } = useCart();
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [note, setNote] = useState('');

  const sentimentSummary = useMemo(() => {
    const itemReviews = reviews.filter((r) => r.menuId === item.id);
    return analyzeSentiment(itemReviews, 4.8);
  }, [reviews, item.id]);

  const stallOpen = isTenantOpen(item.tenantId);
  const available = isMenuAvailable(item.id, item.tenantId);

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
      <div
        className={`bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs transition-shadow duration-200 flex flex-col justify-between group ${
          !available ? 'opacity-75' : 'hover:shadow-md'
        }`}
      >
        <div>
          <div className="relative w-full h-48 bg-slate-100 overflow-hidden">
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className={`object-cover transition-transform duration-300 ${
                !available ? 'grayscale' : 'group-hover:scale-102'
              }`}
            />

            {!available && (
              <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center z-10">
                <span className="px-3.5 py-1.5 rounded-md bg-rose-700 text-white text-xs font-black tracking-wider uppercase shadow">
                  {!stallOpen ? 'Stan Sedang Tutup' : 'Stok Habis'}
                </span>
              </div>
            )}

            <div className="absolute top-2.5 left-2.5 bg-blue-950/90 text-white text-xs font-bold px-2.5 py-1 rounded">
              {item.tenantName}
            </div>

            <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
              {item.isPopular && (
                <span className="bg-blue-800 text-white text-xs font-extrabold px-2.5 py-0.5 rounded shadow-xs">
                  FAVORIT
                </span>
              )}
              {item.spicyLevel && item.spicyLevel > 0 && (
                <span className="bg-rose-700 text-white text-xs font-bold px-2 py-0.5 rounded flex items-center gap-1 shadow-xs">
                  <Flame className="w-3.5 h-3.5 fill-white" />
                  <span>Lvl {item.spicyLevel}</span>
                </span>
              )}
            </div>
          </div>

          <div className="p-4 flex flex-col">
            <h3 className="font-extrabold text-slate-900 text-base leading-snug line-clamp-1 mb-1.5 group-hover:text-blue-900 transition-colors">
              {item.name}
            </h3>

            {sentimentSummary.totalReviews > 0 ? (
              <button
                type="button"
                onClick={() => onOpenReviews?.(item)}
                className={`inline-flex items-center px-2 py-0.5 rounded-md border w-fit mb-2 transition cursor-pointer ${
                  sentimentSummary.isNegativeMajority
                    ? 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                    : 'bg-amber-50 border-amber-200 hover:bg-amber-100'
                }`}
                title="Lihat rating & ulasan rasa"
              >
                <StarRating
                  rating={sentimentSummary.averageRating}
                  size="xs"
                  muted={sentimentSummary.isNegativeMajority}
                  textClassName={`text-[11px] font-black ${
                    sentimentSummary.isNegativeMajority ? 'text-slate-700' : 'text-amber-800'
                  }`}
                />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenReviews?.(item)}
                className="inline-flex items-center px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 w-fit mb-2 hover:bg-slate-100 transition cursor-pointer"
              >
                Belum ada ulasan
              </button>
            )}

            <p className="text-xs sm:text-sm text-slate-600 line-clamp-2 leading-relaxed mb-2.5">
              {item.description}
            </p>

            {/* Sentiment filter: show positive conclusion ONLY when positive comments dominate */}
            {!sentimentSummary.isNegativeMajority && sentimentSummary.positiveComments.length > 0 ? (
              <button
                type="button"
                onClick={() => onOpenReviews?.(item)}
                className="text-left p-2 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 hover:bg-emerald-100/80 transition cursor-pointer"
              >
                <span className="font-extrabold text-emerald-800 block mb-0.5">
                  Kesimpulan Rasa ({sentimentSummary.positiveCount} ulasan positif)
                </span>
                <span className="line-clamp-1 text-emerald-700">
                  &ldquo;{sentimentSummary.positiveComments[0].comment}&rdquo;
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenReviews?.(item)}
                className="text-left text-[11px] font-bold text-blue-800 hover:text-blue-950 transition cursor-pointer w-fit"
              >
                + Beri Rating &amp; Ulasan
              </button>
            )}
          </div>
        </div>

        <div className="p-4 pt-0 flex items-center justify-between gap-3 border-t border-slate-100 mt-auto">
          <div>
            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider block">
              Harga
            </span>
            <span className="text-base sm:text-lg font-black text-blue-950">
              {formatRupiah(item.price)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!available ? (
              <button
                type="button"
                disabled
                className="bg-slate-200 text-slate-500 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-lg cursor-not-allowed"
              >
                {!stallOpen ? 'Stan Tutup' : 'Habis'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowNoteModal(true)}
                  className="p-2.5 rounded-lg border border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                  title="Tambah Catatan"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>

                {totalQtyInCart === 0 ? (
                  <button
                    type="button"
                    onClick={() => addToCart(item)}
                    className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-lg shadow-xs transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah</span>
                  </button>
                ) : (
                  <div className="flex items-center bg-blue-50 border border-blue-300 rounded-lg px-2 py-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, -1)}
                      className="p-1 text-blue-900 hover:bg-blue-200/70 rounded transition cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="text-sm font-black text-blue-950 px-2.5 min-w-[28px] text-center">
                      {totalQtyInCart}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="p-1 text-blue-900 hover:bg-blue-200/70 rounded transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showNoteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setShowNoteModal(false)}
            />

            <div className="relative bg-white rounded-lg max-w-sm w-full p-5 shadow-2xl border border-slate-300 z-10">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base font-bold text-slate-900">
                  Catatan Menu
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-600 mb-3">
                Tambahkan catatan khusus untuk: <strong className="text-slate-900">{item.name}</strong>
              </p>

              <textarea
                rows={3}
                placeholder="Contoh: Sambal dipisah, es sedikit, tidak pakai bawang..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 text-slate-900 placeholder-slate-400 mb-4 resize-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNoteModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleAddWithNote}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-blue-900 hover:bg-blue-800 text-white rounded-lg cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan & Tambah</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
