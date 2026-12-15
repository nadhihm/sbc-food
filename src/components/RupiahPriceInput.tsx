'use client';

import React from 'react';
import { formatThousandsInput } from '@/lib/menuHelpers';

export default function RupiahPriceInput({
  value,
  onChange,
  placeholder = 'Contoh: 10.000',
  hasError = false,
}: {
  value: string;
  onChange: (formatted: string) => void;
  placeholder?: string;
  hasError?: boolean;
}) {
  return (
    <div className="relative flex items-center">
      <span className="absolute left-3 text-xs sm:text-sm font-extrabold text-slate-500 pointer-events-none select-none">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(formatThousandsInput(e.target.value))}
        placeholder={placeholder}
        className={`w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-bold text-slate-900 border ${
          hasError
            ? 'border-rose-500 bg-rose-50/40'
            : 'bg-slate-50 border-slate-300'
        }`}
      />
    </div>
  );
}
