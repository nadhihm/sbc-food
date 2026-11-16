'use client';

import React from 'react';
import { TENANTS } from '@/data/mockData';
import { Store, Flame, Coffee, CupSoda } from 'lucide-react';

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
  const categories = [
    { id: 'all', label: 'Semua Menu', icon: Store },
    { id: 'makanan', label: 'Makanan Berat', icon: Flame },
    { id: 'minuman', label: 'Minuman Segar', icon: CupSoda },
    { id: 'snack', label: 'Camilan / Kopi', icon: Coffee },
  ];

  return (
    <div className="px-4 py-3 space-y-3">
      {/* Tenant Carousel / Pills */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Daftar Stan SBC Food
          </span>
          <span className="text-xs text-orange-600 font-semibold">
            {TENANTS.length} Stan Aktif
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedTenantId('all')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
              selectedTenantId === 'all'
                ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>Semua Stan</span>
          </button>

          {TENANTS.map((tenant) => {
            const isSelected = selectedTenantId === tenant.id;
            return (
              <button
                key={tenant.id}
                type="button"
                onClick={() => setSelectedTenantId(tenant.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                  isSelected
                    ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{tenant.avatar}</span>
                <span>{tenant.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-md font-normal ${
                    isSelected ? 'bg-orange-700 text-orange-100' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  ★ {tenant.rating}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-orange-100 text-orange-800 font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
