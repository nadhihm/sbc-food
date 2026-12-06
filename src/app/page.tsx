'use client';

import React, { useState, useMemo } from 'react';
import Header from '@/components/Header';
import Banner from '@/components/Banner';
import TenantFilter from '@/components/TenantFilter';
import MenuCard from '@/components/MenuCard';
import CartDrawer from '@/components/CartDrawer';
import CheckoutModal from '@/components/CheckoutModal';
import OrderReceiptModal from '@/components/OrderReceiptModal';
import OrdersHistoryModal from '@/components/OrdersHistoryModal';
import VirtualConcierge from '@/components/VirtualConcierge';
import { TENANTS } from '@/data/mockData';
import { useCart } from '@/context/CartContext';
import { ShoppingBag, ArrowRight, UtensilsCrossed } from 'lucide-react';
import { Order } from '@/types';
import { motion, AnimatePresence } from 'framer-motion';

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTenantId, setSelectedTenantId] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const { totalItems, totalPrice, setActiveOrder, menuItems } = useCart();

  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) => {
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
  }, [menuItems, selectedTenantId, selectedCategory, searchQuery]);

  const activeTenantName = useMemo(() => {
    if (selectedTenantId === 'all') return 'Semua Menu SBC Food';
    const t = TENANTS.find((item) => item.id === selectedTenantId);
    return t ? t.name : 'Stan Kuliner';
  }, [selectedTenantId]);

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

        <div className="px-4 sm:px-6 py-2.5 flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-blue-950 tracking-tight">
              {activeTenantName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              Menampilkan {filteredMenuItems.length} pilihan menu tersedia
            </p>
          </div>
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
                <MenuCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </main>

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
    </div>
  );
}
