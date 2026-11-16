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
import { MENU_ITEMS, TENANTS } from '@/data/mockData';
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

  const { totalItems, totalPrice, setActiveOrder } = useCart();

  const filteredMenuItems = useMemo(() => {
    return MENU_ITEMS.filter((item) => {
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
  }, [selectedTenantId, selectedCategory, searchQuery]);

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

      <main className="max-w-4xl mx-auto w-full flex-1">
        <Banner />

        <TenantFilter
          selectedTenantId={selectedTenantId}
          setSelectedTenantId={setSelectedTenantId}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
        />

        <div className="px-4 py-2 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-blue-950 tracking-tight">
              {activeTenantName}
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              Menampilkan {filteredMenuItems.length} pilihan menu tersedia
            </p>
          </div>
        </div>

        <div className="px-4 py-2">
          {filteredMenuItems.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl border border-slate-200 p-8 text-center my-6 shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
                <UtensilsCrossed className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">
                Menu Tidak Ditemukan
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                Tidak ada menu yang cocok dengan &quot;{searchQuery}&quot;. Coba cari nama makanan lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedTenantId('all');
                  setSelectedCategory('all');
                }}
                className="px-4 py-2 bg-blue-950 text-white text-xs font-bold rounded-xl hover:bg-blue-900 transition cursor-pointer"
              >
                Tampilkan Semua Menu
              </button>
            </motion.div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredMenuItems.map((item) => (
                <MenuCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </main>

      <AnimatePresence>
        {totalItems > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="fixed bottom-4 left-4 right-4 z-40 max-w-lg mx-auto"
          >
            <div
              onClick={() => setIsCartOpen(true)}
              className="bg-blue-950 text-white rounded-2xl p-3.5 shadow-2xl flex items-center justify-between cursor-pointer hover:bg-blue-900 transition border border-blue-800/60"
            >
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-xs">
                  <ShoppingBag className="w-5 h-5" />
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white text-blue-900 rounded-full flex items-center justify-center text-[10px] font-black shadow">
                    {totalItems}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-blue-200 font-medium block">
                    Total Keranjang
                  </span>
                  <span className="text-sm font-black text-white">
                    {formatRupiah(totalPrice)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xs transition">
                <span>Buka Keranjang</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </motion.div>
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
