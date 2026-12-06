'use client';

import React, { useMemo } from 'react';
import { TENANTS } from '@/data/mockData';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment } from '@/lib/sentiment';
import { Store, Flame, Coffee, CupSoda, Clock } from 'lucide-react';

interface TenantFilterProps {
  selectedTenantId: string;
  setSelectedTenantId: (id: string) => void;
  selectedCategory: string;
  setSelectedCategory: (cat: string) => void;
}

export default function TenantFilter({
  selectedTenantId,
  setSelectedTenantId,
  selectedCategory,
  setSelectedCategory,
}: TenantFilterProps) {
  const { isTenantOpen, reviews, getTenantOperatingHours } = useCart();

  const sortedTenants = useMemo(() => {
    return TENANTS.map((tenant) => {
      const tenantReviews = reviews.filter((r) => r.tenantId === tenant.id);
      const summary = analyzeSentiment(tenantReviews, tenant.rating);
      return { tenant, summary };
    }).sort((a, b) => {
      if (a.summary.isNegativeMajority !== b.summary.isNegativeMajority) {
        return a.summary.isNegativeMajority ? 1 : -1;
      }
      return b.summary.averageRating - a.summary.averageRating;
    });
  }, [reviews]);

  const categories = [
    { id: 'all', label: 'Semua Menu', icon: Store },
    { id: 'makanan', label: 'Makanan Berat', icon: Flame },
    { id: 'minuman', label: 'Minuman Segar', icon: CupSoda },
    { id: 'snack', label: 'Camilan / Kopi', icon: Coffee },
  ];

  return (
    <div className="px-4 sm:px-6 py-4 space-y-3.5">
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600">
            Daftar Stan SBC Food
          </span>
          <span className="text-xs sm:text-sm text-blue-900 font-bold bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
            {TENANTS.length} Stan Kampus
          </span>
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedTenantId('all')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer shrink-0 border ${
              selectedTenantId === 'all'
                ? 'bg-blue-900 text-white border-blue-900 shadow-sm'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span>Semua Stan</span>
          </button>

          {sortedTenants.map(({ tenant, summary }) => {
            const isSelected = selectedTenantId === tenant.id;
            const open = isTenantOpen(tenant.id);
            const hours = getTenantOperatingHours(tenant.id);
            return (
              <button
                key={tenant.id}
                type="button"
                onClick={() => setSelectedTenantId(tenant.id)}
                className={`flex flex-col items-start gap-0.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                  isSelected
                    ? 'bg-blue-900 text-white border-blue-900 shadow-sm'
                    : !open
                    ? 'bg-slate-100 text-slate-500 border-slate-300 hover:bg-slate-200/70'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{tenant.avatar}</span>
                  <span>{tenant.name}</span>
                  {!open ? (
                    <span className="text-[10px] px-2 py-0.5 rounded font-black uppercase bg-rose-100 text-rose-700">
                      Tutup
                    </span>
                  ) : summary.totalReviews === 0 ? (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                        isSelected
                          ? 'bg-blue-800 text-blue-100'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      Baru
                    </span>
                  ) : (
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-bold ${
                        isSelected
                          ? 'bg-blue-800 text-blue-100'
                          : summary.isNegativeMajority
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      ★ {summary.averageRating.toFixed(1)}
                    </span>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold pl-6 ${
                    isSelected
                      ? 'text-blue-200'
                      : !open
                      ? 'text-rose-600'
                      : 'text-slate-500'
                  }`}
                >
                  <Clock className="w-2.5 h-2.5 shrink-0" />
                  <span>
                    {open ? `${hours.openTime} – ${hours.closeTime} WIB` : 'Tutup Sementara'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer shrink-0 border ${
                isSelected
                  ? 'bg-blue-950 text-white border-blue-950 shadow-xs'
                  : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
