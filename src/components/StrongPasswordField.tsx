'use client';

import React, { useState } from 'react';
import { Check, Circle, Eye, EyeOff, RefreshCw } from 'lucide-react';

export interface PasswordStrengthResult {
  isValid: boolean;
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  noSpaces: boolean;
}

export function evaluateStrongPassword(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const noSpaces = password.length > 0 && !/\s/.test(password);

  return {
    isValid: minLength && hasUpper && hasLower && hasNumber && hasSymbol && noSpaces,
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSymbol,
    noSpaces,
  };
}

function pickRandomChar(pool: string): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return pool[arr[0] % pool.length];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generateStrongPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!?';
  const all = upper + lower + digits + symbols;

  const chars: string[] = [
    pickRandomChar(upper),
    pickRandomChar(lower),
    pickRandomChar(digits),
    pickRandomChar(symbols),
  ];

  while (chars.length < Math.max(8, length)) {
    chars.push(pickRandomChar(all));
  }

  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

interface StrongPasswordFieldProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  confirmLabel?: string;
  confirmValue?: string;
  onConfirmChange?: (nextValue: string) => void;
  confirmPlaceholder?: string;
  passwordError?: string;
  confirmError?: string;
  required?: boolean;
  disabled?: boolean;
}

export default function StrongPasswordField({
  label,
  value,
  onChange,
  placeholder = 'Min. 8 karakter (A-Z, a-z, 0-9, simbol)',
  confirmLabel = 'Konfirmasi Password',
  confirmValue,
  onConfirmChange,
  confirmPlaceholder = 'Ulangi password di atas...',
  passwordError,
  confirmError,
  required = false,
  disabled = false,
}: StrongPasswordFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const strength = evaluateStrongPassword(value);
  const hasWhitespace = /\s/.test(value);
  const showConfirmField = typeof onConfirmChange === 'function';
  const confirmEntered = (confirmValue ?? '').length > 0;
  const isConfirmMatch = confirmEntered && confirmValue === value;

  const criteria = [
    { ok: strength.minLength, text: 'Min. 8 karakter' },
    { ok: strength.hasUpper, text: 'Huruf besar (A-Z)' },
    { ok: strength.hasLower, text: 'Huruf kecil (a-z)' },
    { ok: strength.hasNumber, text: 'Angka (0-9)' },
    { ok: strength.hasSymbol, text: 'Simbol (!@#$%...)' },
  ];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
          {label} {required && <span className="text-rose-600">*</span>}
        </label>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            const generated = generateStrongPassword(10);
            onChange(generated);
            if (onConfirmChange) {
              onConfirmChange(generated);
              setShowConfirm(true);
            }
            setShowPassword(true);
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[10px] font-bold cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className="w-2.5 h-2.5" />
          Buat Acak
        </button>
      </div>

      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="new-password"
          className={`w-full pl-3 pr-9 py-2 text-xs border rounded-lg font-mono ${
            passwordError
              ? 'border-rose-500 bg-rose-50/40'
              : value.length === 0
                ? 'border-slate-300 bg-slate-50'
                : strength.isValid
                  ? 'border-emerald-500 bg-emerald-50/40'
                  : 'border-amber-400 bg-slate-50'
          }`}
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-0.5">
        {criteria.map((item) => (
          <div
            key={item.text}
            className={`flex items-center gap-1 text-[10px] font-semibold ${
              item.ok ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {item.ok ? (
              <Check className="w-3 h-3 text-emerald-600 shrink-0" />
            ) : (
              <Circle className="w-2.5 h-2.5 text-slate-300 shrink-0" />
            )}
            <span>{item.text}</span>
          </div>
        ))}
      </div>

      {hasWhitespace && (
        <p className="text-[10px] font-bold text-rose-600">
          Password tidak boleh mengandung spasi.
        </p>
      )}
      {passwordError && (
        <p className="text-[11px] font-bold text-rose-600">{passwordError}</p>
      )}

      {showConfirmField && (
        <div className="pt-1.5 space-y-1">
          <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
            {confirmLabel} {required && <span className="text-rose-600">*</span>}
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmValue ?? ''}
              onChange={(e) => onConfirmChange(e.target.value)}
              placeholder={confirmPlaceholder}
              disabled={disabled}
              autoComplete="new-password"
              className={`w-full pl-3 pr-9 py-2 text-xs border rounded-lg font-mono ${
                confirmError
                  ? 'border-rose-500 bg-rose-50/40'
                  : !confirmEntered
                    ? 'border-slate-300 bg-slate-50'
                    : isConfirmMatch
                      ? 'border-emerald-500 bg-emerald-50/40'
                      : 'border-rose-400 bg-rose-50/30'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Lihat konfirmasi password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
          {confirmError && !confirmEntered && (
            <p className="text-[11px] font-bold text-rose-600">{confirmError}</p>
          )}
          {confirmEntered && (
            <p
              className={`flex items-center gap-1 text-[10px] font-bold ${
                isConfirmMatch ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {isConfirmMatch ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>Password cocok.</span>
                </>
              ) : (
                <span>Konfirmasi password belum cocok.</span>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
