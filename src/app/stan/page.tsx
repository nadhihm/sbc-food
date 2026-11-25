'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { TENANTS, MENU_ITEMS } from '@/data/mockData';
import { useCart } from '@/context/CartContext';
import {
  ChefHat,
  Clock,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Flame,
  ArrowLeft,
  Store,
  DollarSign,
  Utensils,
  Bell,
  RefreshCw,
} from 'lucide-react';

export default function StanKitchenPage() {
  const [selectedTenantId, setSelectedTenantId] = useState<string>('t-3d');
  const [statusFilter, setStatusFilter] = useState<'all' | 'antri' | 'dimasak' | 'siap' | 'selesai'>('all');
  const [isStallOpen, setIsStallOpen] = useState<boolean>(true);

  const { orders, updateTenantOrderStatus } = useCart();

  const currentTenant = useMemo(() => {
    return TENANTS.find((t) => t.id === selectedTenantId) || TENANTS[0];
  }, [selectedTenantId]);

  const tenantMenu = useMemo(() => {
    return MENU_ITEMS.filter((m) => m.tenantId === selectedTenantId);
  }, [selectedTenantId]);

  const tenantOrdersList = useMemo(() => {
    const list: Array<{
      orderId: string;
      customerName: string;
      tableNumber: string;
      orderType: 'dine-in' | 'takeaway';
      paymentMethod: 'qris' | 'tunai_kasir';
      paymentStatus: 'menunggu_pembayaran' | 'lunas';
      createdAt: string;
      subOrder: {
        tenantId: string;
        tenantName: string;
        queueNumber: string;
        status: 'antri' | 'dimasak' | 'siap' | 'selesai';
        items: Array<{
          menuId: string;
          menuName: string;
          price: number;
          quantity: number;
          notes?: string;
        }>;
        subtotal: number;
      };
    }> = [];

    orders.forEach((ord) => {
      const foundSub = ord.tenantOrders.find((to) => to.tenantId === selectedTenantId);
      if (foundSub) {
        list.push({
          orderId: ord.id,
          customerName: ord.customerName,
          tableNumber: ord.tableNumber,
          orderType: ord.orderType,
          paymentMethod: ord.paymentMethod,
          paymentStatus: ord.paymentStatus,
          createdAt: ord.createdAt,
          subOrder: foundSub,
        });
      }
    });

    return list;
  }, [orders, selectedTenantId]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return tenantOrdersList;
    return tenantOrdersList.filter((item) => item.subOrder.status === statusFilter);
  }, [tenantOrdersList, statusFilter]);

  const countAntri = tenantOrdersList.filter((o) => o.subOrder.status === 'antri').length;
  const countDimasak = tenantOrdersList.filter((o) => o.subOrder.status === 'dimasak').length;
  const countSiap = tenantOrdersList.filter((o) => o.subOrder.status === 'siap').length;
  const countSelesai = tenantOrdersList.filter((o) => o.subOrder.status === 'selesai').length;

  const totalRevenue = tenantOrdersList.reduce((acc, o) => acc + o.subOrder.subtotal, 0);
  const totalPortions = tenantOrdersList.reduce(
    (acc, o) => acc + o.subOrder.items.reduce((sum, it) => sum + it.quantity, 0),
    0
  );

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-blue-950 text-white border-b border-blue-900 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-blue-200 hover:text-white transition cursor-pointer border border-blue-800 flex items-center gap-1.5 text-xs font-bold"
              title="Kembali ke Layar Mahasiswa"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Layar Mahasiswa</span>
            </Link>

            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center border border-blue-800">
                <ChefHat className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-lg font-black tracking-tight text-white">
                    Kitchen Display SBC
                  </h1>
                  <span className="text-[10px] font-bold bg-blue-800 text-blue-200 px-2 py-0.5 rounded border border-blue-700">
                    DAPUR STAN
                  </span>
                </div>
                <p className="text-[11px] text-blue-200 hidden sm:block">
                  Sentra Kuliner BLU UIN Raden Fatah Palembang
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsStallOpen(!isStallOpen)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                isStallOpen
                  ? 'bg-emerald-900/60 border-emerald-500 text-emerald-200'
                  : 'bg-rose-900/60 border-rose-500 text-rose-200'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isStallOpen ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              <span>{isStallOpen ? 'Stan Buka' : 'Stan Tutup'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto w-full px-4 py-4 space-y-4">
        {/* Stall Selector Bar */}
        <div className="bg-white rounded-lg p-3.5 border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-blue-900" />
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              Pilih Layar Stan Anda:
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {TENANTS.map((t) => {
              const isSelected = t.id === selectedTenantId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTenantId(t.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-blue-900 text-white border-blue-900 shadow-xs'
                      : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <span>{t.avatar}</span>
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Stall Header & Stats Banner */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-lg p-4 sm:p-5 border border-blue-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-800/80 text-blue-200 text-xs font-bold mb-1 border border-blue-700">
              <span>{currentTenant.location}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <span>{currentTenant.avatar}</span>
              <span>Layar Dapur: {currentTenant.name}</span>
            </h2>
            <p className="text-xs text-blue-200">
              Pesanan masuk otomatis tersaring khusus untuk dapur {currentTenant.name}.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3">
            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3.5 py-2 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                Total Porsi Terjual
              </span>
              <span className="text-lg font-black text-white">
                {totalPortions} Porsi
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3.5 py-2 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                Omzet Stan Sesi Ini
              </span>
              <span className="text-lg font-black text-emerald-300">
                {formatRupiah(totalRevenue)}
              </span>
            </div>
          </div>
        </div>

        {/* Filter Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Semua ({tenantOrdersList.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('antri')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'antri'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Perlu Dimasak</span>
            {countAntri > 0 && (
              <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black flex items-center justify-center">
                {countAntri}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('dimasak')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'dimasak'
                ? 'bg-blue-900 text-white border-blue-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Sedang Dimasak</span>
            {countDimasak > 0 && (
              <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-black flex items-center justify-center">
                {countDimasak}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('siap')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'siap'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Siap Diambil</span>
            {countSiap > 0 && (
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black flex items-center justify-center">
                {countSiap}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('selesai')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
              statusFilter === 'selesai'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Selesai ({countSelesai})
          </button>
        </div>

        {/* Order Ticket Cards Grid */}
        <div>
          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-300 p-10 text-center shadow-xs">
              <Utensils className="w-12 h-12 text-slate-300 mx-auto mb-2" />
              <h3 className="text-base font-bold text-slate-900 mb-1">
                Belum Ada Tiket Pesanan
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                Pesanan dari mahasiswa untuk stan {currentTenant.name} akan otomatis tampil di sini saat checkout.
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-900 text-white rounded-lg text-xs font-bold hover:bg-blue-800 transition"
              >
                <span>Coba Buat Pesanan di Layar Mahasiswa</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredOrders.map((ord) => {
                const sub = ord.subOrder;
                const isPaid = ord.paymentStatus === 'lunas';

                return (
                  <div
                    key={`${ord.orderId}-${sub.tenantId}`}
                    className={`bg-white rounded-lg border-2 shadow-xs flex flex-col justify-between overflow-hidden transition ${
                      sub.status === 'siap'
                        ? 'border-emerald-500 bg-emerald-50/20'
                        : sub.status === 'dimasak'
                        ? 'border-blue-700'
                        : sub.status === 'selesai'
                        ? 'border-slate-300 opacity-70'
                        : 'border-amber-400'
                    }`}
                  >
                    {/* Ticket Header */}
                    <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-mono font-bold text-slate-700">
                            {ord.orderId}
                          </span>
                          <span className="text-[11px] text-slate-400">• {ord.createdAt}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 mt-0.5">
                          {ord.customerName}
                        </h4>
                      </div>

                      {/* Large Queue Box */}
                      <div className="text-right">
                        <span className="inline-block bg-blue-950 text-white font-black text-base px-3 py-1 rounded shadow-xs tracking-wider">
                          {sub.queueNumber}
                        </span>
                      </div>
                    </div>

                    {/* Meta: Table & Payment Status */}
                    <div className="px-3.5 py-2 bg-slate-100/60 border-b border-slate-200 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1 font-bold text-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-blue-900" />
                        <span>
                          {ord.tableNumber === 'Takeaway' ? 'Bungkus (Takeaway)' : `Meja ${ord.tableNumber}`}
                        </span>
                      </div>

                      <div>
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            <span>LUNAS (QRIS)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                            <AlertCircle className="w-3 h-3 text-amber-700" />
                            <span>TUNAI KASIR</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Order Items List (This tenant's items only) */}
                    <div className="p-3.5 space-y-2 flex-1">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                        Daftar Masakan:
                      </span>

                      {sub.items.map((it, idx) => (
                        <div key={idx} className="bg-slate-50 p-2 rounded border border-slate-200">
                          <div className="flex items-start justify-between text-xs font-bold text-slate-900">
                            <span>
                              <strong className="text-blue-900 text-sm mr-1">{it.quantity}x</strong>
                              {it.menuName}
                            </span>
                            <span className="text-slate-600 font-medium">
                              {formatRupiah(it.price * it.quantity)}
                            </span>
                          </div>

                          {it.notes && (
                            <div className="mt-1 p-1 bg-amber-100/80 border border-amber-300 rounded text-[11px] font-bold text-amber-900">
                              ⚠️ Catatan: {it.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Subtotal & Status Action Buttons */}
                    <div className="p-3.5 border-t border-slate-200 bg-slate-50 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Subtotal Stan:</span>
                        <span className="text-sm font-black text-blue-950">
                          {formatRupiah(sub.subtotal)}
                        </span>
                      </div>

                      {/* Dynamic Action Button based on status */}
                      {sub.status === 'antri' && (
                        <button
                          type="button"
                          onClick={() => updateTenantOrderStatus(ord.orderId, sub.tenantId, 'dimasak')}
                          className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Flame className="w-4 h-4 text-amber-300" />
                          <span>Mulai Masak Sekarang</span>
                        </button>
                      )}

                      {sub.status === 'dimasak' && (
                        <button
                          type="button"
                          onClick={() => updateTenantOrderStatus(ord.orderId, sub.tenantId, 'siap')}
                          className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Bell className="w-4 h-4" />
                          <span>Makanan Siap (Panggil Antrean)</span>
                        </button>
                      )}

                      {sub.status === 'siap' && (
                        <button
                          type="button"
                          onClick={() => updateTenantOrderStatus(ord.orderId, sub.tenantId, 'selesai')}
                          className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Sudah Diambil Mahasiswa</span>
                        </button>
                      )}

                      {sub.status === 'selesai' && (
                        <div className="text-center py-1 text-xs font-bold text-slate-500 bg-slate-200 rounded">
                          ✓ Pesanan Selesai
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Menu Stock Management for this Stall */}
        <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs mt-6">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Menu & Ketersediaan Stok ({currentTenant.name})
              </h3>
              <p className="text-xs text-slate-500">
                Pedagang bisa memantau menu yang aktif di sistem foodcourt.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {tenantMenu.map((m) => (
              <div
                key={m.id}
                className="border border-slate-200 p-2.5 rounded-lg flex items-center justify-between gap-2 bg-slate-50"
              >
                <div className="min-w-0">
                  <h5 className="text-xs font-bold text-slate-900 truncate">
                    {m.name}
                  </h5>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {formatRupiah(m.price)}
                  </span>
                </div>

                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                  Tersedia
                </span>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
