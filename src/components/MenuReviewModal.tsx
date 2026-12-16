'use client';

import React, { useMemo } from 'react';
import { MenuItem, Tenant } from '@/types';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment } from '@/lib/sentiment';
import StarRating from '@/components/StarRating';
import {
  Clock,
  Info,
  MessageSquareHeart,
  Plus,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';

interface MenuReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetMenu?: MenuItem | null;
  targetTenant?: Tenant | null;
}

export default function MenuReviewModal({
  isOpen,
  onClose,
  targetMenu,
  targetTenant,
}: MenuReviewModalProps) {
  const {
    reviews,
    addToCart,
    isMenuAvailable,
    isTenantOpen,
    getTenantOperatingHours,
  } = useCart();

  const targetReviews = useMemo(() => {
    if (targetMenu) {
      return reviews.filter((r) => r.menuId === targetMenu.id);
    }
    if (targetTenant) {
      return reviews.filter(
        (r) => r.tenantId === targetTenant.id && r.menuId === '__store__'
      );
    }
    return [];
  }, [reviews, targetMenu, targetTenant]);

  const summary = useMemo(() => {
    return analyzeSentiment(targetReviews, targetTenant?.rating ?? 4.8);
  }, [targetReviews, targetTenant]);

  if (!isOpen || (!targetMenu && !targetTenant)) return null;

  const isStoreMode = !targetMenu && Boolean(targetTenant);
  const title = targetMenu ? targetMenu.name : targetTenant?.name || 'Ulasan Kedai';
  const subtitle = targetMenu
    ? targetTenant?.name || targetMenu.tenantName
    : targetTenant?.location || '';
  const menuAvailable = targetMenu
    ? isMenuAvailable(targetMenu.id, targetMenu.tenantId)
    : false;
  const tenantHours = targetTenant
    ? getTenantOperatingHours(targetTenant.id)
    : null;
  const tenantOpen = targetTenant ? isTenantOpen(targetTenant.id) : true;

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-xl max-w-lg w-full border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 block">
              {isStoreMode ? 'Rating & Ulasan Kedai' : 'Detail Menu & Ulasan Pembeli'}
            </span>
            <h3 className="text-sm sm:text-base font-black truncate">{title}</h3>
            <p className="text-[11px] text-blue-200 truncate">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-blue-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Menu Detail Preview (when opened from MenuCard) */}
          {targetMenu && (
            <div className="flex flex-col sm:flex-row gap-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <img
                src={targetMenu.imageUrl}
                alt={targetMenu.name}
                className="w-full sm:w-28 h-40 sm:h-24 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800">
                    {targetMenu.tenantName} • {targetMenu.category}
                  </span>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1">
                    {targetMenu.description}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-base font-black text-blue-950">
                    {formatRupiah(targetMenu.price)}
                  </span>
                  {menuAvailable && (
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(targetMenu);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah ke Keranjang</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Store Header Info (when opened from Stall Name) */}
          {isStoreMode && targetTenant && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-2xl shrink-0">{targetTenant.avatar}</span>
                <div className="min-w-0">
                  <span className="text-xs font-extrabold text-slate-900 block truncate">
                    {targetTenant.category}
                  </span>
                  <span className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <Store className="w-3 h-3 text-blue-700" />
                    {targetTenant.location}
                  </span>
                </div>
              </div>
              {tenantHours && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-md bg-white border border-slate-200 text-blue-900 shrink-0">
                  <Clock className="w-3 h-3" />
                  {tenantOpen
                    ? `${tenantHours.openTime}–${tenantHours.closeTime}`
                    : 'Tutup'}
                </span>
              )}
            </div>
          )}

          {/* Numeric Rating Banner */}
          <div
            className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
              summary.totalReviews === 0
                ? 'bg-slate-50 border-slate-200'
                : summary.isNegativeMajority
                  ? 'bg-slate-100 border-slate-300'
                  : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {summary.totalReviews === 0 ? (
                <div className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-slate-600">
                  Belum Ada Rating
                </div>
              ) : (
                <div
                  className={`px-3 py-1.5 rounded-lg border flex items-center ${
                    summary.isNegativeMajority
                      ? 'bg-slate-200 border-slate-300'
                      : 'bg-amber-100/80 border-amber-300'
                  }`}
                >
                  <StarRating
                    rating={summary.averageRating}
                    size="sm"
                    muted={summary.isNegativeMajority}
                    textClassName={`text-sm font-black ${
                      summary.isNegativeMajority ? 'text-slate-700' : 'text-amber-900'
                    }`}
                  />
                </div>
              )}
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  {summary.totalReviews > 0
                    ? `Berdasarkan ${summary.totalReviews} ulasan pembeli`
                    : isStoreMode
                      ? 'Belum ada ulasan kedai'
                      : 'Belum ada ulasan menu ini'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {summary.totalReviews === 0
                    ? 'Ulasan hanya dapat ditulis setelah pesanan berstatus LUNAS.'
                    : summary.isNegativeMajority
                      ? 'Rating rendah — komentar disembunyikan & urutan diturunkan.'
                      : 'Sentimen positif dominan'}
                </p>
              </div>
            </div>
          </div>

          {/* Positive Summary & Positive Comments ONLY when NOT negative majority */}
          {!summary.isNegativeMajority && summary.positiveConclusion && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-800 mb-1">
                  <MessageSquareHeart className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    {isStoreMode
                      ? 'Kesimpulan Ulasan Kedai Positif'
                      : 'Kesimpulan Ulasan Menu Positif'}
                  </span>
                </div>
                <p className="leading-relaxed">{summary.positiveConclusion}</p>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {summary.positiveComments.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900 truncate">
                          {rev.customerName}
                        </span>
                        {rev.verifiedOrderId && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Terverifikasi</span>
                          </span>
                        )}
                      </div>
                      <StarRating
                        rating={rev.rating}
                        size="xs"
                        textClassName="text-[11px] font-black text-amber-700"
                      />
                    </div>
                    <p className="text-slate-700 leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                    <span className="text-[10px] text-slate-400 block">{rev.createdAt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Subtle read-only helper note (No write form inside browsing modal) */}
          <div className="p-3 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900 flex items-start gap-2">
            <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <span>
              Sudah membeli? Tombol <strong>Beri Ulasan</strong> akan muncul otomatis di halaman{' '}
              <strong>Struk / Riwayat Pesanan</strong> setelah pembayaran Anda berstatus{' '}
              <strong>LUNAS</strong>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
