'use client';

import React from 'react';
import { TENANTS } from '@/data/mockData';
import { Store, Flame, Coffee, CupSoda } from 'lucide-react';
import { motion } from 'framer-motion';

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
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-950/70">
            Daftar Stan SBC Food
          </span>
          <span className="text-xs text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100">
            {TENANTS.length} Stan Kampus
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none">
          <motion.button
            whileTap={{ scale: 0.95 }}
            type="button"
            onClick={() => setSelectedTenantId('all')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 border ${
              selectedTenantId === 'all'
                ? 'bg-blue-900 text-white border-blue-900 shadow-sm shadow-blue-900/30'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>Semua Stan</span>
          </motion.button>

          {TENANTS.map((tenant) => {
            const isSelected = selectedTenantId === tenant.id;
            return (
              <motion.button
                key={tenant.id}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setSelectedTenantId(tenant.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 border ${
                  isSelected
                    ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-600/25'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="text-base">{tenant.avatar}</span>
                <span>{tenant.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                    isSelected
                      ? 'bg-orange-700/80 text-orange-100'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  ★ {tenant.rating}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          return (
            <motion.button
              key={cat.id}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
