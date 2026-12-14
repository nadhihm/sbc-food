'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Banner from '@/components/Banner';
import TenantFilter from '@/components/TenantFilter';
import MenuCard from '@/components/MenuCard';
import CartDrawer from '@/components/CartDrawer';
import CheckoutModal from '@/components/CheckoutModal';
import OrderReceiptModal from '@/components/OrderReceiptModal';
import OrdersHistoryModal from '@/components/OrdersHistoryModal';
import VirtualConcierge from '@/components/VirtualConcierge';
import MenuReviewModal from '@/components/MenuReviewModal';
import StarRating from '@/components/StarRating';
import { TENANTS } from '@/data/mockData';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment } from '@/lib/sentiment';
import { ShoppingBag, ArrowRight, UtensilsCrossed, MessageSquareHeart, Clock } from 'lucide-react';
import { Order, MenuItem, Tenant } from '@/types';
import { motion, AnimatePresence } from 'framer-motion';

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTenantId, setSelectedTenantId] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [reviewModalTarget, setReviewModalTarget] = useState<{
    menu?: MenuItem | null;
    tenant?: Tenant | null;
  } | null>(null);

  const {
    totalItems,
    totalPrice,
    setActiveOrder,
    menuItems,
    reviews,
    getTenantOperatingHours,
    isTenantOpen,
  } = useCart();

  const tenantSentimentMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof analyzeSentiment>>();
    TENANTS.forEach((t) => {
      const tReviews = reviews.filter((r) => r.tenantId === t.id);
      map.set(t.id, analyzeSentiment(tReviews, t.rating));
    });
    return map;
  }, [reviews]);

  const menuSentimentMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof analyzeSentiment>>();
    menuItems.forEach((m) => {
      const mReviews = reviews.filter((r) => r.menuId === m.id);
      map.set(m.id, analyzeSentiment(mReviews, 4.8));
    });
    return map;
  }, [menuItems, reviews]);

  const filteredMenuItems = useMemo(() => {
    const filtered = menuItems.filter((item) => {
      const matchTenant =
        selectedTenantId === 'all' || item.tenantId === selectedTenantId;
      const matchCategory =
        selectedCategory === 'all' || item.category === selectedCategory;
      const matchQuery =
        !searchQuery.trim() ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.tenantName.toLowerCase().includes(searchQuery.toLowerCase());

      return matchTenant && matchCategory && matchQuery;
    });

    // Place negative-majority menus (and menus of negative-majority stalls) at the bottom
    return [...filtered].sort((a, b) => {
      const aMenuBad = menuSentimentMap.get(a.id)?.isNegativeMajority ? 1 : 0;
      const bMenuBad = menuSentimentMap.get(b.id)?.isNegativeMajority ? 1 : 0;
      const aTenantBad =
        selectedTenantId === 'all' && tenantSentimentMap.get(a.tenantId)?.isNegativeMajority
          ? 1
          : 0;
      const bTenantBad =
        selectedTenantId === 'all' && tenantSentimentMap.get(b.tenantId)?.isNegativeMajority
          ? 1
          : 0;

      const aIsLast = aMenuBad || aTenantBad;
      const bIsLast = bMenuBad || bTenantBad;
      if (aIsLast !== bIsLast) return aIsLast - bIsLast;

      const aRating = menuSentimentMap.get(a.id)?.averageRating ?? 4.8;
      const bRating = menuSentimentMap.get(b.id)?.averageRating ?? 4.8;
      if (bRating !== aRating) return bRating - aRating;
      return (b.isPopular ? 1 : 0) - (a.isPopular ? 1 : 0);
    });
  }, [
    menuItems,
    selectedTenantId,
    selectedCategory,
    searchQuery,
    menuSentimentMap,
    tenantSentimentMap,
  ]);

  const sortedStoreCards = useMemo(() => {
    return TENANTS.map((t) => {
      const summary = tenantSentimentMap.get(t.id)!;
      const storePositiveComments = (summary?.positiveComments || []).filter(
        (r) => r.menuId === '__store__'
      );
      const displayPositiveComments =
        storePositiveComments.length > 0
          ? storePositiveComments
          : summary?.positiveComments || [];
      return {
        tenant: t,
        summary,
        displayPositiveComments,
      };
    }).sort((a, b) => {
      if (a.summary.isNegativeMajority !== b.summary.isNegativeMajority) {
        return a.summary.isNegativeMajority ? 1 : -1;
      }
      return b.summary.averageRating - a.summary.averageRating;
    });
  }, [tenantSentimentMap]);

  const selectedTenant = useMemo(() => {
    if (selectedTenantId === 'all') return null;
    return TENANTS.find((item) => item.id === selectedTenantId) || null;
  }, [selectedTenantId]);

  const selectedTenantSummary = useMemo(() => {
    if (!selectedTenant) return null;
    return tenantSentimentMap.get(selectedTenant.id) || null;
  }, [selectedTenant, tenantSentimentMap]);

  const activeTenantName = selectedTenant ? selectedTenant.name : 'Semua Menu SBC Food';

  const handleSelectHistoricalOrder = (order: Order) => {
    setActiveOrder(order);
    setIsReceiptOpen(true);
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-28">
      <Header
        onOpenCart={() => setIsCartOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      <main className="max-w-6xl mx-auto w-full flex-1">
        <Banner />

        <TenantFilter
          selectedTenantId={selectedTenantId}
          setSelectedTenantId={setSelectedTenantId}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />

        <div className="px-4 sm:px-6 py-2.5 space-y-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-blue-950 tracking-tight">
              {activeTenantName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Menampilkan {filteredMenuItems.length} pilihan menu tersedia
            </p>
          </div>

          {/* All Stalls Positive Comments Overview above Menu Grid */}
          {selectedTenantId === 'all' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {sortedStoreCards.map(({ tenant, summary, displayPositiveComments }) => (
                <button
                  key={tenant.id}
                  type="button"
                  onClick={() => setReviewModalTarget({ tenant })}
                  className={`text-left rounded-xl border p-3 transition cursor-pointer flex flex-col justify-between gap-2 ${
                    summary.isNegativeMajority
                      ? 'bg-slate-100 border-slate-300 hover:bg-slate-200/70'
                      : 'bg-white border-slate-200 hover:border-blue-300 shadow-2xs'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{tenant.avatar}</span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                        {tenant.name}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-blue-700 shrink-0" />
                        <span>
                          {isTenantOpen(tenant.id)
                            ? `${getTenantOperatingHours(tenant.id).openTime}–${getTenantOperatingHours(tenant.id).closeTime}`
                            : 'Sedang Tutup'}
                        </span>
                      </span>
                      {summary.totalReviews === 0 ? (
                        <span className="text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded shrink-0">
                          Baru
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded shrink-0 border ${
                            summary.isNegativeMajority
                              ? 'bg-slate-200 border-slate-300'
                              : 'bg-amber-50 border-amber-200'
                          }`}
                        >
                          <StarRating
                            rating={summary.averageRating}
                            size="xs"
                            muted={summary.isNegativeMajority}
                            textClassName={`text-[11px] font-black ${
                              summary.isNegativeMajority ? 'text-slate-700' : 'text-amber-800'
                            }`}
                          />
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Positive store comment ONLY when NOT negative majority */}
                  {summary.totalReviews === 0 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-500">
                      Belum ada ulasan toko — klik untuk beri penilaian.
                    </div>
                  ) : (
                    !summary.isNegativeMajority &&
                    displayPositiveComments[0] && (
                      <div className="bg-emerald-50/80 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-[11px] text-emerald-900">
                        <p className="line-clamp-2 leading-snug">
                          &ldquo;{displayPositiveComments[0].comment}&rdquo;
                        </p>
                        <span className="text-[10px] font-bold text-emerald-700 block mt-0.5">
                          — {displayPositiveComments[0].customerName}
                        </span>
                      </div>
                    )
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Selected Stall Rating & Positive Store Comments Card */}
          {selectedTenant && selectedTenantSummary && (
            <div
              className={`rounded-xl border p-4 shadow-xs transition ${
                selectedTenantSummary.isNegativeMajority
                  ? 'bg-slate-100 border-slate-300'
                  : 'bg-white border-blue-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-2xl shrink-0">
                    {selectedTenant.avatar}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-slate-900">
                        {selectedTenant.name}
                      </span>
                      {selectedTenantSummary.totalReviews === 0 ? (
                        <span className="text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-md">
                          Belum ada ulasan
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md border ${
                            selectedTenantSummary.isNegativeMajority
                              ? 'bg-slate-200 border-slate-300'
                              : 'bg-amber-50 border-amber-200'
                          }`}
                        >
                          <StarRating
                            rating={selectedTenantSummary.averageRating}
                            size="sm"
                            muted={selectedTenantSummary.isNegativeMajority}
                            textClassName={`text-xs font-black ${
                              selectedTenantSummary.isNegativeMajority
                                ? 'text-slate-700'
                                : 'text-amber-900'
                            }`}
                          />
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span>
                        {selectedTenant.location} • {selectedTenant.category}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                        <Clock className="w-3 h-3 text-blue-700" />
                        <span>
                          {isTenantOpen(selectedTenant.id)
                            ? `Buka ${getTenantOperatingHours(selectedTenant.id).openTime} – ${getTenantOperatingHours(selectedTenant.id).closeTime} WIB`
                            : 'Sedang Tutup'}
                        </span>
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReviewModalTarget({ tenant: selectedTenant })}
                  className="px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold transition cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  {selectedTenantSummary.isNegativeMajority
                    ? 'Beri Rating Toko'
                    : `Lihat & Beri Ulasan Toko (${selectedTenantSummary.totalReviews})`}
                </button>
              </div>

              {/* Show positive store conclusion & positive comments ONLY if NOT negative majority */}
              {!selectedTenantSummary.isNegativeMajority &&
                selectedTenantSummary.positiveConclusion && (
                  <div className="mt-3 pt-3 border-t border-slate-200 space-y-2">
                    <div className="flex items-start gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                      <MessageSquareHeart className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div>
                        <strong className="block text-emerald-950">
                          Kesimpulan Ulasan Toko &amp; Menu:
                        </strong>
                        <span>{selectedTenantSummary.positiveConclusion}</span>
                      </div>
                    </div>

                    {selectedTenantSummary.positiveComments.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[...selectedTenantSummary.positiveComments]
                          .sort((a, b) =>
                            (a.menuId === '__store__' ? 0 : 1) -
                            (b.menuId === '__store__' ? 0 : 1)
                          )
                          .slice(0, 2)
                          .map((rev) => (
                            <div
                              key={rev.id}
                              className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-700"
                            >
                              <div className="flex items-center justify-between font-bold text-slate-900 mb-0.5 gap-2">
                                <span className="truncate">
                                  {rev.customerName}
                                  {rev.menuId === '__store__' ? ' • Ulasan Toko' : ''}
                                </span>
                                <StarRating
                                  rating={rev.rating}
                                  size="xs"
                                  textClassName="text-[11px] font-black text-amber-700"
                                />
                              </div>
                              <p className="line-clamp-1 text-slate-600">
                                &ldquo;{rev.comment}&rdquo;
                              </p>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-2">
          {filteredMenuItems.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-300 p-10 text-center my-6 shadow-xs">
              <div className="w-16 h-16 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                <UtensilsCrossed className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1">
                Menu Tidak Ditemukan
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto mb-4">
                Tidak ada menu yang cocok dengan kata kunci &quot;{searchQuery}&quot;. Silakan coba cari menu lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedTenantId('all');
                  setSelectedCategory('all');
                }}
                className="px-5 py-2.5 bg-blue-900 text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-blue-800 transition cursor-pointer"
              >
                Tampilkan Semua Menu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
              {filteredMenuItems.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  onOpenReviews={(menu) => setReviewModalTarget({ menu })}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 border-t border-slate-200 mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>SBC Food • Sentra Kuliner Terpadu UIN Raden Fatah Palembang</span>
        <div className="flex items-center gap-3 font-bold">
          <Link href="/stan" className="text-slate-600 hover:text-blue-900 transition">
            Portal Dapur Stan
          </Link>
          <span className="text-slate-300">•</span>
          <Link href="/kasir" className="text-slate-600 hover:text-blue-900 transition">
            Loket Kasir
          </Link>
          <span className="text-slate-300">•</span>
          <Link href="/admin" className="text-blue-900 hover:underline transition">
            Admin BLU
          </Link>
        </div>
      </footer>

      <AnimatePresence>
        {totalItems > 0 && (
          <div className="fixed bottom-4 left-4 right-4 z-40 max-w-xl mx-auto">
            <div
              onClick={() => setIsCartOpen(true)}
              className="bg-blue-950 text-white rounded-lg p-3.5 shadow-2xl flex items-center justify-between cursor-pointer hover:bg-blue-900 transition border border-blue-800"
            >
              <div className="flex items-center gap-3">
                <div className="relative w-11 h-11 rounded-md bg-blue-900 flex items-center justify-center text-white font-bold text-xs shadow-xs border border-blue-700">
                  <ShoppingBag className="w-5 h-5 text-blue-100" />
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white text-blue-950 rounded-full flex items-center justify-center text-xs font-black shadow">
                    {totalItems}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-blue-200 font-medium block">
                    Total Pesanan ({totalItems} item)
                  </span>
                  <span className="text-base sm:text-lg font-black text-white">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm px-4 py-2.5 rounded-md shadow-xs transition">
                <span>Buka Keranjang</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <VirtualConcierge />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        onProceedCheckout={() => setIsCheckoutOpen(true)}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onSuccess={() => setIsReceiptOpen(true)}
      />

      <OrderReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
      />

      <OrdersHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onSelectOrder={handleSelectHistoricalOrder}
      />

      <MenuReviewModal
        key={reviewModalTarget?.menu?.id || reviewModalTarget?.tenant?.id || 'closed'}
        isOpen={Boolean(reviewModalTarget)}
        onClose={() => setReviewModalTarget(null)}
        targetMenu={reviewModalTarget?.menu}
        targetTenant={reviewModalTarget?.tenant}
      />
    </div>
  );
}
