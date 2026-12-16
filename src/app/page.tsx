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
import PostOrderReviewModal from '@/components/PostOrderReviewModal';
import StarRating from '@/components/StarRating';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment } from '@/lib/sentiment';
import { ShoppingBag, ArrowRight, UtensilsCrossed, Clock, MessageSquare } from 'lucide-react';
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
  const [reviewOrderTarget, setReviewOrderTarget] = useState<Order | null>(null);

  const {
    totalItems,
    totalPrice,
    setActiveOrder,
    tenants,
    menuItems,
    reviews,
    getTenantOperatingHours,
    isTenantOpen,
  } = useCart();

  const tenantSentimentMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof analyzeSentiment>>();
    tenants.forEach((t) => {
      const tReviews = reviews.filter((r) => r.tenantId === t.id);
      map.set(t.id, analyzeSentiment(tReviews, t.rating));
    });
    return map;
  }, [tenants, reviews]);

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

  const selectedTenant = useMemo(() => {
    if (selectedTenantId === 'all') return null;
    return tenants.find((item) => item.id === selectedTenantId) || null;
  }, [tenants, selectedTenantId]);

  const selectedStoreOnlySummary = useMemo(() => {
    if (!selectedTenant) return null;
    const storeOnlyReviews = reviews.filter(
      (r) => r.tenantId === selectedTenant.id && r.menuId === '__store__'
    );
    return analyzeSentiment(storeOnlyReviews, selectedTenant.rating);
  }, [selectedTenant, reviews]);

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
    <div className="min-h-dvh bg-slate-50 flex flex-col pb-24 sm:pb-28">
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

          {/* Compact Stall Header (Store rating & store-only reviews attached to stall name) */}
          {selectedTenant && selectedStoreOnlySummary && (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-2xl shrink-0">
                  {selectedTenant.avatar}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-slate-900">
                      {selectedTenant.name}
                    </span>
                    {selectedStoreOnlySummary.totalReviews === 0 ? (
                      <span className="text-[11px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                        Belum ada ulasan kedai
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewModalTarget({ tenant: selectedTenant })}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md border cursor-pointer transition ${
                          selectedStoreOnlySummary.isNegativeMajority
                            ? 'bg-slate-200 border-slate-300 hover:bg-slate-300'
                            : 'bg-amber-50 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        <StarRating
                          rating={selectedStoreOnlySummary.averageRating}
                          size="sm"
                          muted={selectedStoreOnlySummary.isNegativeMajority}
                          textClassName={`text-xs font-black ${
                            selectedStoreOnlySummary.isNegativeMajority
                              ? 'text-slate-700'
                              : 'text-amber-900'
                          }`}
                        />
                      </button>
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-blue-50 text-blue-950 border border-slate-300 hover:border-blue-300 text-xs font-bold transition cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <MessageSquare className="w-3.5 h-3.5 text-blue-800" />
                <span>
                  {selectedStoreOnlySummary.isNegativeMajority ||
                  selectedStoreOnlySummary.totalReviews === 0
                    ? 'Rating Kedai'
                    : `Ulasan Kedai (${selectedStoreOnlySummary.totalReviews})`}
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="px-3 sm:px-6 py-2">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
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

      <footer className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-6 pb-24 sm:pb-6 border-t border-slate-200 mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
        <span>SBC Food • Sentra Kuliner Terpadu UIN Raden Fatah Palembang</span>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-bold">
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
          <div className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 z-40 max-w-xl mx-auto pb-[env(safe-area-inset-bottom)]">
            <div
              onClick={() => setIsCartOpen(true)}
              className="bg-blue-950 text-white rounded-lg p-3 sm:p-3.5 shadow-2xl flex items-center justify-between gap-2 cursor-pointer hover:bg-blue-900 transition border border-blue-800"
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="relative w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-md bg-blue-900 flex items-center justify-center text-white font-bold text-xs shadow-xs border border-blue-700">
                  <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-blue-100" />
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white text-blue-950 rounded-full flex items-center justify-center text-xs font-black shadow">
                    {totalItems}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] sm:text-xs text-blue-200 font-medium block truncate">
                    Total ({totalItems} item)
                  </span>
                  <span className="text-sm sm:text-lg font-black text-white whitespace-nowrap">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm px-3 sm:px-4 py-2 sm:py-2.5 rounded-md shadow-xs transition shrink-0 whitespace-nowrap">
                <span>Buka Keranjang</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
        onOpenReview={(ord) => setReviewOrderTarget(ord)}
      />

      <OrdersHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        onSelectOrder={handleSelectHistoricalOrder}
        onOpenReview={(ord) => setReviewOrderTarget(ord)}
      />

      <MenuReviewModal
        key={reviewModalTarget?.menu?.id || reviewModalTarget?.tenant?.id || 'closed'}
        isOpen={Boolean(reviewModalTarget)}
        onClose={() => setReviewModalTarget(null)}
        targetMenu={reviewModalTarget?.menu}
        targetTenant={reviewModalTarget?.tenant}
      />

      <PostOrderReviewModal
        order={reviewOrderTarget}
        onClose={() => setReviewOrderTarget(null)}
      />
    </div>
  );
}
