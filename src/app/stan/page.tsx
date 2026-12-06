'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useCart, DEFAULT_OPERATING_HOURS } from '@/context/CartContext';
import { TENANTS } from '@/data/mockData';
import { MenuItem } from '@/types';
import { supabase } from '@/lib/supabase';
import {
  ChefHat,
  Clock,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Flame,
  Store,
  Bell,
  Lock,
  User,
  LogOut,
  Utensils,
  GraduationCap,
  KeyRound,
  Eye,
  EyeOff,
  Volume2,
  VolumeX,
  TrendingUp,
  QrCode,
  Banknote,
  PackageCheck,
  PackageX,
  RotateCcw,
  ClipboardCopy,
  Check,
  Loader2,
  Search,
  Pencil,
  History,
  Plus,
  ImagePlus,
  X,
  ShieldAlert,
} from 'lucide-react';

interface AuthenticatedTenant {
  username: string;
  tenantId: string;
  tenantName: string;
  location: string;
  avatar: string;
}

interface StockActivityEntry {
  id: string;
  timestamp: string;
  action:
    | 'STOK HABIS'
    | 'TERSEDIA'
    | 'PULIHKAN SEMUA'
    | 'EDIT MENU'
    | 'TAMBAH MENU'
    | 'TUTUP STAN'
    | 'BUKA STAN'
    | 'UBAH JAM';
  targetName: string;
  note?: string;
}

const KNOWN_TENANT_IDS = new Set(['t-3d', 't-pempek', 't-jus', 't-kopi']);

function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function RupiahPriceInput({
  value,
  onChange,
  placeholder = '10.000',
}: {
  value: string;
  onChange: (formatted: string) => void;
  placeholder?: string;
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
        className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-bold text-slate-900"
      />
    </div>
  );
}

function createNeutralMenuPlaceholder(category: 'makanan' | 'minuman' | 'snack'): string {
  const label = category === 'minuman' ? 'Minuman' : category === 'snack' ? 'Camilan' : 'Makanan';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#eef2f7"/><circle cx="200" cy="126" r="42" fill="#dbeafe"/><path d="M185 110v32m10-32v14a8 8 0 0 0 16 0v-14m0 14v18" stroke="#1e3a8a" stroke-width="4" stroke-linecap="round" fill="none"/><text x="200" y="205" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" fill="#475569">${label} SBC</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function resizeMenuImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid.'));
      img.onload = () => {
        const maxWidth = 560;
        const maxHeight = 420;
        let width = img.width;
        let height = img.height;
        const scale = Math.min(maxWidth / width, maxHeight / height, 1);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

const OPERATING_TIME_SLOTS = [
  '06:00',
  '06:30',
  '07:00',
  '07:30',
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
];

function OperatingHoursSelector({
  openScheduleMode,
  setOpenScheduleMode,
  customOpenTime,
  setCustomOpenTime,
  customCloseTime,
  setCustomCloseTime,
  label = 'Pilih Jam Operasional Stan:',
}: {
  openScheduleMode: 'biasa' | 'custom';
  setOpenScheduleMode: (mode: 'biasa' | 'custom') => void;
  customOpenTime: string;
  setCustomOpenTime: (time: string) => void;
  customCloseTime: string;
  setCustomCloseTime: (time: string) => void;
  label?: string;
}) {
  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">
        {label}
      </label>

      {/* Easy tap cards — no manual keyboard typing needed */}
      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          onClick={() => {
            setOpenScheduleMode('biasa');
            setCustomOpenTime(DEFAULT_OPERATING_HOURS.openTime);
            setCustomCloseTime(DEFAULT_OPERATING_HOURS.closeTime);
          }}
          className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
            openScheduleMode === 'biasa'
              ? 'bg-emerald-50 border-emerald-600 shadow-xs'
              : 'bg-white border-slate-300 hover:bg-slate-50'
          }`}
        >
          <div>
            <span className="text-sm font-black text-slate-900 block">
              Seperti Biasa (Normal)
            </span>
            <span className="text-xs font-bold text-emerald-700">
              Jam {DEFAULT_OPERATING_HOURS.openTime} – {DEFAULT_OPERATING_HOURS.closeTime} WIB
            </span>
          </div>
          <span
            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
              openScheduleMode === 'biasa'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-300'
            }`}
          >
            {openScheduleMode === 'biasa' && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpenScheduleMode('custom')}
          className={`w-full text-left p-3.5 rounded-xl border-2 transition cursor-pointer flex items-center justify-between gap-3 ${
            openScheduleMode === 'custom'
              ? 'bg-blue-50 border-blue-700 shadow-xs'
              : 'bg-white border-slate-300 hover:bg-slate-50'
          }`}
        >
          <div>
            <span className="text-sm font-black text-slate-900 block">
              Custom (Pilih Jam Sendiri)
            </span>
            <span className="text-xs text-slate-600">
              Pilih jam buka &amp; jam tutup lewat daftar tanpa mengetik
            </span>
          </div>
          <span
            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
              openScheduleMode === 'custom'
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-300'
            }`}
          >
            {openScheduleMode === 'custom' && <Check className="w-3.5 h-3.5" />}
          </span>
        </button>
      </div>

      {openScheduleMode === 'custom' && (
        <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-blue-950 mb-1">
                Buka Dari Jam
              </label>
              <select
                value={customOpenTime}
                onChange={(e) => setCustomOpenTime(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-black bg-white border-2 border-blue-300 rounded-lg focus:outline-none focus:border-blue-700 cursor-pointer"
              >
                {OPERATING_TIME_SLOTS.slice(0, -2).map((slot) => (
                  <option key={slot} value={slot}>
                    {slot} WIB
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-blue-950 mb-1">
                Sampai Jam
              </label>
              <select
                value={customCloseTime}
                onChange={(e) => setCustomCloseTime(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-black bg-white border-2 border-blue-300 rounded-lg focus:outline-none focus:border-blue-700 cursor-pointer"
              >
                {OPERATING_TIME_SLOTS.slice(2).map((slot) => (
                  <option key={slot} value={slot}>
                    {slot} WIB
                  </option>
                ))}
              </select>
            </div>
          </div>

          {customOpenTime >= customCloseTime && (
            <p className="text-[11px] font-bold text-red-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Jam tutup harus lebih akhir dari jam buka.</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const STORAGE_KEY_AUTH = 'sbc_tenant_auth_v1';

let sharedAudioCtx: AudioContext | null = null;
let cachedIndonesianVoice: SpeechSynthesisVoice | null = null;
let cachedLocalIndonesianVoice: SpeechSynthesisVoice | null = null;
let speechPrimed = false;
let activeSpeechSessionId = 0;
let activeAttemptId = 0;
let intentionallyStoppedSpeech = false;
let activeKeepAliveTimer: ReturnType<typeof setInterval> | null = null;
let activeSpeechWatchdog: ReturnType<typeof setTimeout> | null = null;
let activeSpeechRetryTimer: ReturnType<typeof setTimeout> | null = null;

function clearSpeechTimers() {
  if (activeKeepAliveTimer) {
    clearInterval(activeKeepAliveTimer);
    activeKeepAliveTimer = null;
  }
  if (activeSpeechWatchdog) {
    clearTimeout(activeSpeechWatchdog);
    activeSpeechWatchdog = null;
  }
  if (activeSpeechRetryTimer) {
    clearTimeout(activeSpeechRetryTimer);
    activeSpeechRetryTimer = null;
  }
}

function stopKitchenSpeech() {
  intentionallyStoppedSpeech = true;
  activeSpeechSessionId += 1;
  clearSpeechTimers();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sharedAudioCtx = new AudioCtx();
      sharedAudioCtx.onstatechange = () => {
        if (
          sharedAudioCtx &&
          (sharedAudioCtx.state === 'suspended' ||
            (sharedAudioCtx.state as string) === 'interrupted')
        ) {
          sharedAudioCtx.resume().catch(() => {});
        }
      };
    }
  }
  return sharedAudioCtx;
}

function loadIndonesianVoice() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;

  const isId = (v: SpeechSynthesisVoice) =>
    v.lang === 'id-ID' || v.lang.toLowerCase().startsWith('id');

  cachedLocalIndonesianVoice =
    voices.find((v) => isId(v) && v.localService) || null;

  // Prefer natural/neural Indonesian voices first (e.g. Microsoft Gadis Natural / Google Bahasa Indonesia)
  cachedIndonesianVoice =
    voices.find((v) => isId(v) && v.name.toLowerCase().includes('natural')) ||
    voices.find((v) => isId(v) && v.name.toLowerCase().includes('google')) ||
    voices.find((v) => isId(v) && v.name.toLowerCase().includes('gadis')) ||
    voices.find((v) => isId(v)) ||
    null;
}

function cleanMenuTextForSpeech(text: string): string {
  return text
    .replace(/\s*\+\s*/g, ' plus ')
    .replace(/\s*&\s*/g, ' dan ')
    .replace(/\s*\/\s*/g, ' atau ')
    .trim();
}

function formatSpokenOrderItems(
  items: Array<{ menuName: string; quantity: number; notes?: string }>
): string {
  const parts = items.map((it) => {
    const cleanName = cleanMenuTextForSpeech(it.menuName);
    const notePart = it.notes ? `, catatan ${cleanMenuTextForSpeech(it.notes)}` : '';
    return `${it.quantity} ${cleanName}${notePart}`;
  });

  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]}, dan ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, dan ${parts[parts.length - 1]}`;
}

function formatTableLabel(tableNumber: string): string {
  return tableNumber === 'Takeaway' ? 'Bungkus' : `Meja ${tableNumber}`;
}

function buildIncomingOrderSpeech(
  customerName: string,
  tableNumber: string,
  items: Array<{ menuName: string; quantity: number; notes?: string }>
): string {
  const cleanName = customerName.trim();
  const whoPhrase =
    cleanName && cleanName.toLowerCase() !== 'mahasiswa'
      ? `atas nama ${cleanName}`
      : 'dari mahasiswa';
  const locationPhrase =
    tableNumber === 'Takeaway'
      ? 'pesanan bungkus'
      : `untuk Meja ${tableNumber}`;
  const itemsPhrase = formatSpokenOrderItems(items);
  return `Halo kak! Ada pesanan baru masuk ${whoPhrase}, ${locationPhrase}. Pesanannya: ${itemsPhrase}.`;
}

function buildReadyCallSpeech(
  tableNumber: string,
  customerName: string,
  items: Array<{ menuName: string; quantity: number; notes?: string }>
): string {
  const itemsPhrase = formatSpokenOrderItems(items);
  const cleanName = customerName.trim();
  const namePart =
    cleanName && cleanName.toLowerCase() !== 'mahasiswa'
      ? ` kak ${cleanName}`
      : ' kak';
  const locationPart =
    tableNumber === 'Takeaway'
      ? 'pesanan bungkus Anda'
      : `pesanan Meja ${tableNumber}`;
  return `Halo${namePart}, ${locationPart} sudah siap nih! Pesanan ${itemsPhrase} silakan diambil ya.`;
}

function buildUnexecutedReminderSpeech(
  customerName: string,
  tableNumber: string,
  items: Array<{ menuName: string; quantity: number; notes?: string }>
): string {
  const cleanName = customerName.trim();
  const whoPhrase =
    cleanName && cleanName.toLowerCase() !== 'mahasiswa'
      ? `atas nama ${cleanName}`
      : 'dari mahasiswa';
  const locationPhrase =
    tableNumber === 'Takeaway'
      ? 'pesanan bungkus'
      : `untuk Meja ${tableNumber}`;
  const itemsPhrase = formatSpokenOrderItems(items);
  return `Halo kak! Pesanan ${whoPhrase}, ${locationPhrase} masih menunggu nih. Pesanannya: ${itemsPhrase}. Segera eksekusi ya!`;
}

function unlockKitchenAudio(fromUserGesture = false): Promise<void> {
  loadIndonesianVoice();
  if (
    fromUserGesture &&
    !speechPrimed &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      const synth = window.speechSynthesis;
      synth.resume();
      if (!synth.speaking && !synth.pending) {
        const primer = new SpeechSynthesisUtterance('.');
        primer.volume = 0.001;
        primer.rate = 10;
        primer.lang = 'id-ID';
        synth.speak(primer);
      }
      speechPrimed = true;
    } catch {
      // Ignore speech priming error
    }
  }
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    return ctx.resume().catch(() => {});
  }
  return Promise.resolve();
}

function getRemainingSpeechText(fullText: string, charIndex: number): string {
  if (charIndex <= 15 || charIndex >= fullText.length - 10) {
    return fullText;
  }
  let wordStart = charIndex;
  while (wordStart > 0 && fullText[wordStart - 1] !== ' ') {
    wordStart -= 1;
  }
  const sliced = fullText.slice(wordStart).trim();
  return sliced.length >= 8 ? sliced : fullText;
}

function speakIndonesian(text: string, onStarted?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    loadIndonesianVoice();
    const synth = window.speechSynthesis;
    const sessionId = ++activeSpeechSessionId;
    clearSpeechTimers();

    let startedNotified = false;

    const notifyStarted = () => {
      if (activeSpeechWatchdog) {
        clearTimeout(activeSpeechWatchdog);
        activeSpeechWatchdog = null;
      }
      if (!startedNotified) {
        startedNotified = true;
        onStarted?.();
      }
    };

    const triggerSpeak = (
      currentText: string,
      mode: 'preferred' | 'local_fallback',
      retryCount: number
    ) => {
      if (activeSpeechSessionId !== sessionId || intentionallyStoppedSpeech) return;

      const attemptId = ++activeAttemptId;
      clearSpeechTimers();

      const utterance = new SpeechSynthesisUtterance(currentText);
      utterance.lang = 'id-ID';
      if (mode === 'preferred' && cachedIndonesianVoice) {
        utterance.voice = cachedIndonesianVoice;
      } else if (mode === 'local_fallback' && cachedLocalIndonesianVoice) {
        utterance.voice = cachedLocalIndonesianVoice;
      }
      utterance.rate = 1.04;
      utterance.pitch = 1.08;
      utterance.volume = 1.0;

      // Prevent Chromium/Edge garbage collection from killing utterance prematurely
      (window as unknown as { __sbcActiveUtterance?: SpeechSynthesisUtterance }).__sbcActiveUtterance =
        utterance;

      let utteranceStartedAt = 0;
      let lastCharIndex = 0;
      let handledEnd = false;
      const minExpectedMs = Math.min(2800, Math.max(550, Math.round(currentText.length * 24)));

      const isCurrentAttempt = () =>
        activeSpeechSessionId === sessionId &&
        activeAttemptId === attemptId &&
        !intentionallyStoppedSpeech;

      activeKeepAliveTimer = setInterval(() => {
        if (!isCurrentAttempt()) {
          clearSpeechTimers();
          return;
        }
        if (synth.paused) {
          synth.resume();
        }
      }, 250);

      utterance.onstart = () => {
        if (!isCurrentAttempt()) return;
        utteranceStartedAt = Date.now();
        notifyStarted();
      };

      utterance.onboundary = (ev) => {
        if (!isCurrentAttempt()) return;
        if (typeof ev.charIndex === 'number' && ev.charIndex > lastCharIndex) {
          lastCharIndex = ev.charIndex;
        }
      };

      utterance.onpause = () => {
        if (isCurrentAttempt()) {
          synth.resume();
        }
      };

      const scheduleContinue = (nextMode: 'preferred' | 'local_fallback') => {
        if (handledEnd || !isCurrentAttempt()) return;
        handledEnd = true;
        clearSpeechTimers();
        if (retryCount >= 3) return;
        const remaining = getRemainingSpeechText(currentText, lastCharIndex);
        activeSpeechRetryTimer = setTimeout(() => {
          triggerSpeak(remaining, nextMode, retryCount + 1);
        }, 420);
      };

      utterance.onerror = () => {
        if (!isCurrentAttempt()) {
          return;
        }
        const nextMode = mode === 'preferred' ? 'local_fallback' : mode;
        scheduleContinue(nextMode);
      };

      utterance.onend = () => {
        if (handledEnd || !isCurrentAttempt()) {
          return;
        }
        const elapsed = utteranceStartedAt > 0 ? Date.now() - utteranceStartedAt : 0;
        // If another notification/audio stream interrupted TTS abruptly before it could finish, resume it
        if (utteranceStartedAt === 0 || elapsed < minExpectedMs) {
          scheduleContinue(mode);
          return;
        }
        handledEnd = true;
        clearSpeechTimers();
      };

      if (mode === 'preferred') {
        activeSpeechWatchdog = setTimeout(() => {
          if (isCurrentAttempt() && utteranceStartedAt === 0) {
            synth.cancel();
            triggerSpeak(currentText, 'local_fallback', retryCount + 1);
          }
        }, 1200);
      }

      synth.resume();
      synth.speak(utterance);
    };

    intentionallyStoppedSpeech = false;
    if (synth.speaking || synth.pending) {
      activeAttemptId += 1;
      synth.cancel();
      activeSpeechRetryTimer = setTimeout(() => triggerSpeak(text, 'preferred', 0), 80);
    } else {
      triggerSpeak(text, 'preferred', 0);
    }
  } catch {
    // Speech synthesis unavailable
  }
}

async function playKitchenChime(
  kind: 'new_order' | 'call_queue' | 'reminder' | 'test',
  speechText?: string,
  onSpeechStarted?: () => void
) {
  try {
    const ctx = getAudioContext();
    let chimeDurationMs = 350;
    let chimePlayed = false;

    if (ctx) {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // Suspended until gesture
        }
      }

      if (ctx.state === 'running') {
        const notes =
          kind === 'reminder'
            ? [987.77, 1318.51, 987.77, 1318.51]
            : kind === 'call_queue'
              ? [659.25, 783.99, 1046.5]
              : kind === 'new_order'
                ? [880, 1174.66]
                : [783.99, 1046.5];
        const stepSec = kind === 'reminder' ? 0.15 : 0.18;

        notes.forEach((freq, idx) => {
          const startTime = ctx.currentTime + idx * stepSec;

          const oscMain = ctx.createOscillator();
          const gainMain = ctx.createGain();
          oscMain.type = 'triangle';
          oscMain.frequency.setValueAtTime(freq, startTime);

          gainMain.gain.setValueAtTime(0.001, startTime);
          gainMain.gain.exponentialRampToValueAtTime(kind === 'reminder' ? 0.5 : 0.42, startTime + 0.02);
          gainMain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.52);

          oscMain.connect(gainMain);
          gainMain.connect(ctx.destination);
          oscMain.start(startTime);
          oscMain.stop(startTime + 0.55);

          const oscOver = ctx.createOscillator();
          const gainOver = ctx.createGain();
          oscOver.type = 'sine';
          oscOver.frequency.setValueAtTime(freq * 2, startTime);

          gainOver.gain.setValueAtTime(0.001, startTime);
          gainOver.gain.exponentialRampToValueAtTime(0.18, startTime + 0.015);
          gainOver.gain.exponentialRampToValueAtTime(0.001, startTime + 0.35);

          oscOver.connect(gainOver);
          gainOver.connect(ctx.destination);
          oscOver.start(startTime);
          oscOver.stop(startTime + 0.38);
        });

        chimePlayed = true;
        chimeDurationMs = notes.length * Math.round(stepSec * 1000) + 220;
      } else {
        chimeDurationMs = 50;
      }
    }

    if (speechText) {
      setTimeout(() => {
        speakIndonesian(speechText, onSpeechStarted);
      }, chimeDurationMs);
    } else if (chimePlayed && onSpeechStarted) {
      onSpeechStarted();
    }
  } catch {
    if (speechText) {
      speakIndonesian(speechText, onSpeechStarted);
    }
  }
}

function getElapsedMinutes(
  createdAtTimestamp: number | undefined,
  createdAtStr: string,
  nowMs: number
): number {
  if (typeof createdAtTimestamp === 'number' && createdAtTimestamp > 0) {
    return Math.max(0, Math.floor((nowMs - createdAtTimestamp) / 60000));
  }
  const parts = createdAtStr.replace('.', ':').split(':').map(Number);
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    const d = new Date(nowMs);
    d.setHours(parts[0], parts[1], 0, 0);
    return Math.max(0, Math.floor((nowMs - d.getTime()) / 60000));
  }
  return 0;
}

export default function StanKitchenPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedTenant | null>(null);
  const [usernameInput, setUsernameInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');
  const [usernameError, setUsernameError] = useState<string>('');
  const [passwordError, setPasswordError] = useState<string>('');
  const [fieldsUnlocked, setFieldsUnlocked] = useState<boolean>(false);
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);
  const failedAttemptsRef = useRef<number>(0);
  const lockUntilMsRef = useRef<number>(0);
  const [activeTab, setActiveTab] = useState<'antrean' | 'stok' | 'omzet'>('antrean');
  const [statusFilter, setStatusFilter] = useState<'all' | 'antri' | 'dimasak' | 'siap' | 'selesai'>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(false);
  const [pendingAudioOrder, setPendingAudioOrder] = useState<{
    orderId: string;
    kind: 'new_order' | 'reminder';
    speech: string;
    toast: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [copiedRecap, setCopiedRecap] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Inventory controls, confirmation modals & activity log
  const [stockSearchQuery, setStockSearchQuery] = useState<string>('');
  const [stockFilter, setStockFilter] = useState<'all' | 'makanan' | 'minuman' | 'snack' | 'habis'>('all');
  const [stockConfirmTarget, setStockConfirmTarget] = useState<{
    menu: MenuItem;
    nextSoldOut: boolean;
  } | null>(null);
  const [stockReasonInput, setStockReasonInput] = useState<string>('');
  const [confirmBulkRestoreOpen, setConfirmBulkRestoreOpen] = useState<boolean>(false);
  const [confirmStallToggleOpen, setConfirmStallToggleOpen] = useState<boolean>(false);
  const [editHoursModalOpen, setEditHoursModalOpen] = useState<boolean>(false);
  const [isSavingHours, setIsSavingHours] = useState<boolean>(false);
  const [stallCloseReason, setStallCloseReason] = useState<string>('');
  const [openScheduleMode, setOpenScheduleMode] = useState<'biasa' | 'custom'>('biasa');
  const [customOpenTime, setCustomOpenTime] = useState<string>(DEFAULT_OPERATING_HOURS.openTime);
  const [customCloseTime, setCustomCloseTime] = useState<string>(DEFAULT_OPERATING_HOURS.closeTime);
  const [editingMenuTarget, setEditingMenuTarget] = useState<MenuItem | null>(null);
  const [editMenuName, setEditMenuName] = useState<string>('');
  const [editMenuPrice, setEditMenuPrice] = useState<string>('');
  const [editMenuCategory, setEditMenuCategory] = useState<'makanan' | 'minuman' | 'snack'>('makanan');
  const [editMenuDesc, setEditMenuDesc] = useState<string>('');
  const [editMenuError, setEditMenuError] = useState<string>('');
  const [isSavingMenuEdit, setIsSavingMenuEdit] = useState<boolean>(false);
  const [addMenuModalOpen, setAddMenuModalOpen] = useState<boolean>(false);
  const [addMenuName, setAddMenuName] = useState<string>('');
  const [addMenuPrice, setAddMenuPrice] = useState<string>('');
  const [addMenuCategory, setAddMenuCategory] = useState<'makanan' | 'minuman' | 'snack'>('makanan');
  const [addMenuDesc, setAddMenuDesc] = useState<string>('');
  const [addMenuImageUrl, setAddMenuImageUrl] = useState<string>('');
  const [addMenuError, setAddMenuError] = useState<string>('');
  const [isSavingNewMenu, setIsSavingNewMenu] = useState<boolean>(false);
  const [stockActivityLog, setStockActivityLog] = useState<StockActivityEntry[]>([]);

  const knownPaidOrderIdsRef = useRef<Set<string> | null>(null);
  const prevTenantIdRef = useRef<string | null>(null);
  const pendingSpeechRef = useRef<{
    orderId: string;
    kind: 'new_order' | 'reminder';
    speech: string;
    toast: string;
  } | null>(null);
  const lastPlaybackAttemptRef = useRef<number>(0);
  const lastRemindedAtRef = useRef<Record<string, number>>({});

  const {
    orders,
    updateTenantOrderStatus,
    soldOutMenuIds,
    menuItems,
    toggleTenantOpen,
    setTenantOperatingHours,
    getTenantOperatingHours,
    toggleMenuAvailability,
    resetTenantStock,
    updateMenuDetails,
    addMenuItem,
    isTenantOpen,
    syncStatus,
    isOrdersReady,
  } = useCart();

  useEffect(() => {
    try {
      const savedAuth = localStorage.getItem(STORAGE_KEY_AUTH);
      if (savedAuth) {
        const parsed = JSON.parse(savedAuth) as AuthenticatedTenant;
        if (parsed && KNOWN_TENANT_IDS.has(parsed.tenantId)) {
          setCurrentUser(parsed);
        }
      }
    } catch {
      // LocalStorage fallback
    }
  }, []);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    setUsernameError('');
    setPasswordError('');

    const cleanUser = usernameInput.trim().toLowerCase();
    const rawPass = passwordInput;

    let hasEmptyField = false;
    if (!cleanUser) {
      setUsernameError('Username stan wajib diisi.');
      hasEmptyField = true;
    }
    if (!rawPass.trim()) {
      setPasswordError('Password stan wajib diisi.');
      hasEmptyField = true;
    }
    if (hasEmptyField) {
      setLoginError('Harap lengkapi username dan password stan terlebih dahulu.');
      return;
    }

    const now = Date.now();
    if (now < lockUntilMsRef.current) {
      const waitSecs = Math.ceil((lockUntilMsRef.current - now) / 1000);
      setLoginError(`Terlalu banyak percobaan login gagal. Coba lagi dalam ${waitSecs} detik.`);
      return;
    }

    if (!supabase) {
      setLoginError('Konfigurasi server database Supabase belum tersedia.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const { data, error } = await supabase.rpc('verify_tenant_login', {
        p_username: cleanUser,
        p_password: rawPass,
      });

      if (error) {
        setLoginError('Gagal memverifikasi akun ke server Supabase. Coba lagi.');
        return;
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (row && row.tenant_id && KNOWN_TENANT_IDS.has(row.tenant_id)) {
        failedAttemptsRef.current = 0;
        lockUntilMsRef.current = 0;
        const safeSession: AuthenticatedTenant = {
          tenantId: row.tenant_id,
          username: row.username,
          tenantName: row.tenant_name,
          location: row.location,
          avatar: row.avatar,
        };
        await unlockKitchenAudio(true);
        setAudioUnlocked(true);
        setCurrentUser(safeSession);
        try {
          localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify(safeSession));
        } catch {
          // Fallback
        }
      } else {
        failedAttemptsRef.current += 1;
        if (failedAttemptsRef.current >= 5) {
          lockUntilMsRef.current = Date.now() + 30_000;
          failedAttemptsRef.current = 0;
          setLoginError('Terlalu banyak percobaan login gagal. Silakan tunggu 30 detik.');
        } else {
          setLoginError('Username atau password tidak sesuai. Akses ditolak.');
        }
      }
    } catch {
      setLoginError('Koneksi ke server terputus. Periksa jaringan internet Anda.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setUsernameInput('');
    setPasswordInput('');
    setLoginError('');
    setUsernameError('');
    setPasswordError('');
    setShowPassword(false);
    setFieldsUnlocked(false);
    try {
      localStorage.removeItem(STORAGE_KEY_AUTH);
    } catch {
      // Fallback
    }
  };

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(''), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const markOrderAnnounced = useCallback((tenantId: string, orderId: string) => {
    try {
      const key = `sbc_announced_paid_orders_${tenantId}`;
      const raw = localStorage.getItem(key);
      const existing = raw ? (JSON.parse(raw) as string[]) : [];
      const merged = Array.from(new Set([...existing, orderId])).slice(-150);
      localStorage.setItem(key, JSON.stringify(merged));
    } catch {
      // Fallback
    }
  }, []);

  // Preload Indonesian TTS voices, unlock AudioContext on real gesture, and flush queued speech safely
  useEffect(() => {
    loadIndonesianVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadIndonesianVoice;
    }

    const flushQueuedSpeech = (fromUserGesture: boolean) => {
      if (fromUserGesture) {
        unlockKitchenAudio(true).then(() => {
          const ctx = getAudioContext();
          if (!ctx || ctx.state === 'running') {
            setAudioUnlocked(true);
          }
        });
      }

      if (pendingSpeechRef.current && document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastPlaybackAttemptRef.current < 1200) return;
        lastPlaybackAttemptRef.current = now;

        const queued = pendingSpeechRef.current;
        if (soundEnabled) {
          playKitchenChime(queued.kind, queued.speech, () => {
            if (currentUser) {
              markOrderAnnounced(currentUser.tenantId, queued.orderId);
            }
            if (pendingSpeechRef.current?.orderId === queued.orderId) {
              pendingSpeechRef.current = null;
              setPendingAudioOrder(null);
            }
          });
        }
        showToast(queued.toast);
      }
    };

    const handleUserGesture = () => {
      flushQueuedSpeech(true);
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        flushQueuedSpeech(false);
      }
    };

    window.addEventListener('pointerdown', handleUserGesture);
    window.addEventListener('keydown', handleUserGesture);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.removeEventListener('pointerdown', handleUserGesture);
      window.removeEventListener('keydown', handleUserGesture);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [soundEnabled, showToast, currentUser, markOrderAnnounced]);

  const isStallOpen = currentUser ? isTenantOpen(currentUser.tenantId) : true;
  const activeOperatingHours = currentUser
    ? getTenantOperatingHours(currentUser.tenantId)
    : DEFAULT_OPERATING_HOURS;
  const displayAvatar = currentUser
    ? TENANTS.find((t) => t.id === currentUser.tenantId)?.avatar || currentUser.avatar
    : '';

  const openHoursEditor = () => {
    if (!currentUser) return;
    const savedHours = getTenantOperatingHours(currentUser.tenantId);
    setOpenScheduleMode(savedHours.mode);
    setCustomOpenTime(savedHours.openTime);
    setCustomCloseTime(savedHours.closeTime);
    setConfirmStallToggleOpen(false);
    setEditHoursModalOpen(true);
  };

  useEffect(() => {
    if (!currentUser) {
      setStockActivityLog([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`sbc_stock_activity_${currentUser.tenantId}`);
      if (raw) {
        setStockActivityLog(JSON.parse(raw) as StockActivityEntry[]);
      } else {
        setStockActivityLog([]);
      }
    } catch {
      setStockActivityLog([]);
    }
  }, [currentUser]);

  const appendStockLog = useCallback(
    (action: StockActivityEntry['action'], targetName: string, note?: string) => {
      if (!currentUser) return;
      const entry: StockActivityEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        action,
        targetName,
        note: note?.trim() || undefined,
      };
      setStockActivityLog((prev) => {
        const next = [entry, ...prev].slice(0, 30);
        try {
          localStorage.setItem(`sbc_stock_activity_${currentUser.tenantId}`, JSON.stringify(next));
        } catch {
          // Fallback
        }
        return next;
      });
    },
    [currentUser]
  );

  const tenantMenu = useMemo(() => {
    if (!currentUser) return [];
    return menuItems.filter((m) => m.tenantId === currentUser.tenantId);
  }, [currentUser, menuItems]);

  const filteredTenantMenu = useMemo(() => {
    return tenantMenu.filter((m) => {
      const isSoldOut = soldOutMenuIds.includes(m.id);
      const matchFilter =
        stockFilter === 'all'
          ? true
          : stockFilter === 'habis'
            ? isSoldOut
            : m.category === stockFilter;
      const matchSearch =
        !stockSearchQuery.trim() ||
        m.name.toLowerCase().includes(stockSearchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(stockSearchQuery.toLowerCase());
      return matchFilter && matchSearch;
    });
  }, [tenantMenu, soldOutMenuIds, stockFilter, stockSearchQuery]);

  const soldOutCount = useMemo(() => {
    return tenantMenu.filter((m) => soldOutMenuIds.includes(m.id)).length;
  }, [tenantMenu, soldOutMenuIds]);

  const tenantOrdersList = useMemo(() => {
    if (!currentUser) return [];

    const list: Array<{
      orderId: string;
      customerName: string;
      tableNumber: string;
      orderType: 'dine-in' | 'takeaway';
      paymentMethod: 'qris' | 'tunai_kasir';
      paymentStatus: 'menunggu_pembayaran' | 'lunas';
      createdAt: string;
      createdAtTimestamp?: number;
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
      if (ord.paymentStatus === 'dibatalkan') return;
      const foundSub = ord.tenantOrders.find(
        (to) => to.tenantId === currentUser.tenantId && to.status !== 'dibatalkan'
      );
      if (foundSub) {
        list.push({
          orderId: ord.id,
          customerName: ord.customerName,
          tableNumber: ord.tableNumber,
          orderType: ord.orderType,
          paymentMethod: ord.paymentMethod,
          paymentStatus: ord.paymentStatus as 'menunggu_pembayaran' | 'lunas',
          createdAt: ord.createdAt,
          createdAtTimestamp: ord.createdAtTimestamp,
          subOrder: {
            ...foundSub,
            status: foundSub.status as 'antri' | 'dimasak' | 'siap' | 'selesai',
          },
        });
      }
    });

    return list;
  }, [orders, currentUser]);

  // Detect newly PAID ('lunas') incoming orders so unpaid locked orders wait until paid to announce
  useEffect(() => {
    if (!currentUser) {
      knownPaidOrderIdsRef.current = null;
      prevTenantIdRef.current = null;
      pendingSpeechRef.current = null;
      setPendingAudioOrder(null);
      return;
    }

    if (!isOrdersReady) {
      return;
    }

    const announcedStorageKey = `sbc_announced_paid_orders_${currentUser.tenantId}`;
    let persistedAnnounced = new Set<string>();
    try {
      const raw = localStorage.getItem(announcedStorageKey);
      if (raw) {
        persistedAnnounced = new Set(JSON.parse(raw) as string[]);
      }
    } catch {
      // LocalStorage fallback
    }

    const paidQueueOrders = tenantOrdersList.filter(
      (o) =>
        o.paymentStatus === 'lunas' &&
        o.subOrder.items.length > 0
    );
    const currentPaidIds = new Set(paidQueueOrders.map((o) => o.orderId));

    const queueOrPlayOrder = (orderItem: (typeof paidQueueOrders)[number]) => {
      const speech = buildIncomingOrderSpeech(
        orderItem.customerName,
        orderItem.tableNumber,
        orderItem.subOrder.items
      );
      const toastMsg = `Pesanan lunas siap dimasak: ${orderItem.customerName} (${formatTableLabel(orderItem.tableNumber)})!`;
      showToast(toastMsg);

      if (!soundEnabled) {
        markOrderAnnounced(currentUser.tenantId, orderItem.orderId);
        return;
      }

      const queuedItem = {
        orderId: orderItem.orderId,
        kind: 'new_order' as const,
        speech,
        toast: toastMsg,
      };
      pendingSpeechRef.current = queuedItem;
      setPendingAudioOrder(queuedItem);

      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        lastPlaybackAttemptRef.current = Date.now();
        playKitchenChime('new_order', speech, () => {
          markOrderAnnounced(currentUser.tenantId, orderItem.orderId);
          if (pendingSpeechRef.current?.orderId === orderItem.orderId) {
            pendingSpeechRef.current = null;
            setPendingAudioOrder(null);
          }
        });
      }
    };

    if (prevTenantIdRef.current !== currentUser.tenantId || knownPaidOrderIdsRef.current === null) {
      prevTenantIdRef.current = currentUser.tenantId;
      const now = Date.now();
      const freshUnannounced = paidQueueOrders.filter(
        (o) =>
          o.subOrder.status === 'antri' &&
          !persistedAnnounced.has(o.orderId) &&
          typeof o.createdAtTimestamp === 'number' &&
          now - o.createdAtTimestamp < 180_000
      );
      const freshIdSet = new Set(freshUnannounced.map((o) => o.orderId));

      knownPaidOrderIdsRef.current = currentPaidIds;
      try {
        const stalePaidIds = Array.from(currentPaidIds).filter((id) => !freshIdSet.has(id));
        const merged = Array.from(new Set([...persistedAnnounced, ...stalePaidIds])).slice(-150);
        localStorage.setItem(announcedStorageKey, JSON.stringify(merged));
      } catch {
        // Fallback
      }

      if (freshUnannounced.length > 0) {
        queueOrPlayOrder(freshUnannounced[0]);
      }
      return;
    }

    const newlyPaidOrders = paidQueueOrders.filter(
      (o) =>
        o.subOrder.status === 'antri' &&
        !knownPaidOrderIdsRef.current?.has(o.orderId) &&
        !persistedAnnounced.has(o.orderId)
    );

    knownPaidOrderIdsRef.current = currentPaidIds;

    if (newlyPaidOrders.length > 0) {
      queueOrPlayOrder(newlyPaidOrders[0]);
    }
  }, [tenantOrdersList, currentUser, isOrdersReady, soundEnabled, showToast, markOrderAnnounced]);

  // Repeat alarm + TTS every 5 minutes for paid ('lunas') orders still sitting unexecuted ('antri') >= 5 mins
  const overdueUnexecutedOrders = useMemo(() => {
    return tenantOrdersList.filter((o) => {
      if (o.paymentStatus !== 'lunas' || o.subOrder.status !== 'antri' || o.subOrder.items.length === 0) {
        return false;
      }
      const elapsedMins = getElapsedMinutes(o.createdAtTimestamp, o.createdAt, nowMs);
      return elapsedMins >= 5;
    });
  }, [tenantOrdersList, nowMs]);

  useEffect(() => {
    if (!currentUser || !isOrdersReady || !soundEnabled) return;

    const reminderStorageKey = `sbc_reminded_unexecuted_${currentUser.tenantId}`;
    try {
      const raw = localStorage.getItem(reminderStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        lastRemindedAtRef.current = { ...parsed, ...lastRemindedAtRef.current };
      }
    } catch {
      // Fallback
    }

    if (overdueUnexecutedOrders.length === 0) return;

    const REMINDER_INTERVAL_MS = 5 * 60 * 1000;
    const targetOrder = overdueUnexecutedOrders.find((o) => {
      const lastSent = lastRemindedAtRef.current[o.orderId] || 0;
      return nowMs - lastSent >= REMINDER_INTERVAL_MS;
    });

    if (!targetOrder) return;

    // Avoid colliding if a fresh incoming order announcement was just queued in the last 3 seconds
    if (Date.now() - lastPlaybackAttemptRef.current < 3000) return;

    const speech = buildUnexecutedReminderSpeech(
      targetOrder.customerName,
      targetOrder.tableNumber,
      targetOrder.subOrder.items
    );
    const toastMsg = `⏰ Pengingat: Pesanan ${targetOrder.customerName} (${formatTableLabel(targetOrder.tableNumber)}) masih menunggu — segera eksekusi!`;

    lastRemindedAtRef.current[targetOrder.orderId] = nowMs;
    try {
      localStorage.setItem(reminderStorageKey, JSON.stringify(lastRemindedAtRef.current));
    } catch {
      // Fallback
    }

    const queuedReminder = {
      orderId: targetOrder.orderId,
      kind: 'reminder' as const,
      speech,
      toast: toastMsg,
    };
    pendingSpeechRef.current = queuedReminder;
    setPendingAudioOrder(queuedReminder);
    showToast(toastMsg);

    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      lastPlaybackAttemptRef.current = Date.now();
      playKitchenChime('reminder', speech, () => {
        markOrderAnnounced(currentUser.tenantId, targetOrder.orderId);
        if (pendingSpeechRef.current?.orderId === targetOrder.orderId) {
          pendingSpeechRef.current = null;
          setPendingAudioOrder(null);
        }
      });
    }
  }, [overdueUnexecutedOrders, currentUser, isOrdersReady, soundEnabled, nowMs, showToast, markOrderAnnounced]);

  const filteredOrders = useMemo(() => {
    const base =
      statusFilter === 'all'
        ? tenantOrdersList
        : tenantOrdersList.filter((item) => item.subOrder.status === statusFilter);

    // FIFO order for active tickets (oldest active order first), finished orders at bottom
    return [...base].sort((a, b) => {
      const aDone = a.subOrder.status === 'selesai' ? 1 : 0;
      const bDone = b.subOrder.status === 'selesai' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return (a.createdAtTimestamp || 0) - (b.createdAtTimestamp || 0);
    });
  }, [tenantOrdersList, statusFilter]);

  const countAntri = tenantOrdersList.filter((o) => o.subOrder.status === 'antri').length;
  const countDimasak = tenantOrdersList.filter((o) => o.subOrder.status === 'dimasak').length;
  const countSiap = tenantOrdersList.filter((o) => o.subOrder.status === 'siap').length;
  const countSelesai = tenantOrdersList.filter((o) => o.subOrder.status === 'selesai').length;
  const activeOrdersCount = countAntri + countDimasak + countSiap;

  const qrisRevenue = tenantOrdersList
    .filter((o) => o.paymentMethod === 'qris' && o.paymentStatus === 'lunas')
    .reduce((acc, o) => acc + o.subOrder.subtotal, 0);

  const cashPaidRevenue = tenantOrdersList
    .filter((o) => o.paymentMethod === 'tunai_kasir' && o.paymentStatus === 'lunas')
    .reduce((acc, o) => acc + o.subOrder.subtotal, 0);

  const cashPendingRevenue = tenantOrdersList
    .filter((o) => o.paymentMethod === 'tunai_kasir' && o.paymentStatus === 'menunggu_pembayaran')
    .reduce((acc, o) => acc + o.subOrder.subtotal, 0);

  const totalPaidRevenue = qrisRevenue + cashPaidRevenue;
  const totalRevenue = totalPaidRevenue + cashPendingRevenue;

  const totalPortions = tenantOrdersList.reduce(
    (acc, o) => acc + o.subOrder.items.reduce((sum, it) => sum + it.quantity, 0),
    0
  );

  const topSellingMenus = useMemo(() => {
    const map = new Map<
      string,
      { menuId: string; menuName: string; quantity: number; revenue: number }
    >();

    tenantOrdersList.forEach((ord) => {
      ord.subOrder.items.forEach((it) => {
        const existing = map.get(it.menuId);
        if (existing) {
          existing.quantity += it.quantity;
          existing.revenue += it.price * it.quantity;
        } else {
          map.set(it.menuId, {
            menuId: it.menuId,
            menuName: it.menuName,
            quantity: it.quantity,
            revenue: it.price * it.quantity,
          });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => b.quantity - a.quantity);
  }, [tenantOrdersList]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleCopyRecap = () => {
    if (!currentUser) return;
    const lines = [
      `REKAP PENJUALAN STAN - ${currentUser.tenantName.toUpperCase()}`,
      `Lokasi: ${currentUser.location}`,
      `Total Transaksi: ${tenantOrdersList.length} pesanan (${countSelesai} selesai)`,
      `Total Porsi: ${totalPortions} porsi`,
      `Omzet Lunas (QRIS): ${formatRupiah(qrisRevenue)}`,
      `Omzet Lunas (Tunai Kasir): ${formatRupiah(cashPaidRevenue)}`,
      `Menunggu Bayar Kasir: ${formatRupiah(cashPendingRevenue)}`,
      `Total Omzet Diterima: ${formatRupiah(totalPaidRevenue)}`,
    ];
    try {
      navigator.clipboard.writeText(lines.join('\n'));
      setCopiedRecap(true);
      setTimeout(() => setCopiedRecap(false), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-xl border border-slate-300 p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-blue-900 rounded-xl flex items-center justify-center text-white mx-auto mb-3 shadow-md">
              <ChefHat className="w-8 h-8 text-blue-100" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-blue-50 text-blue-900 text-xs font-bold mb-2 border border-blue-200">
              <GraduationCap className="w-3.5 h-3.5 text-blue-700" />
              <span>SISTEM DAPUR SBC UIN RADEN FATAH</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-blue-950">
              Login Tenant / Stan
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Khusus pengelola stan kuliner resmi Sentra SBC Food.
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-400 rounded-lg text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form
            id="stan-login-form"
            onSubmit={handleLogin}
            noValidate
            autoComplete="off"
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="stan-username"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Username Stan
              </label>
              <div className="relative">
                <User
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${usernameError ? 'text-red-500' : 'text-slate-400'
                    }`}
                />
                <input
                  id="stan-username"
                  name="stan_username_field"
                  type="text"
                  autoComplete="off"
                  data-lpignore="true"
                  readOnly={!fieldsUnlocked}
                  onFocus={() => setFieldsUnlocked(true)}
                  onPointerDown={() => setFieldsUnlocked(true)}
                  placeholder="Masukkan username stan"
                  value={usernameInput}
                  onChange={(e) => {
                    setUsernameInput(e.target.value);
                    if (usernameError) setUsernameError('');
                    if (loginError) setLoginError('');
                  }}
                  className={`w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-lg focus:outline-none focus:ring-2 transition ${usernameError
                      ? 'bg-red-50/50 border border-red-500 text-red-900 placeholder:text-red-300 focus:ring-red-500/20 focus:border-red-600'
                      : 'bg-slate-50 border border-slate-300 text-slate-800 focus:ring-blue-900/20 focus:border-blue-900'
                    }`}
                />
              </div>
              {usernameError && (
                <p className="mt-1.5 text-[11px] font-semibold text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{usernameError}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="stan-password"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Password Stan
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${passwordError ? 'text-red-500' : 'text-slate-400'
                    }`}
                />
                <input
                  id="stan-password"
                  name="stan_password_field"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  data-lpignore="true"
                  readOnly={!fieldsUnlocked}
                  onFocus={() => setFieldsUnlocked(true)}
                  onPointerDown={() => setFieldsUnlocked(true)}
                  placeholder="Masukkan password stan"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError('');
                    if (loginError) setLoginError('');
                  }}
                  className={`w-full pl-9 pr-10 py-2.5 text-xs sm:text-sm rounded-lg focus:outline-none focus:ring-2 transition ${passwordError
                      ? 'bg-red-50/50 border border-red-500 text-red-900 placeholder:text-red-300 focus:ring-red-500/20 focus:border-red-600'
                      : 'bg-slate-50 border border-slate-300 text-slate-800 focus:ring-blue-900/20 focus:border-blue-900'
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded transition cursor-pointer"
                  title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 text-slate-600" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-400 hover:text-slate-600" />
                  )}
                </button>
              </div>
              {passwordError && (
                <p className="mt-1.5 text-[11px] font-semibold text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{passwordError}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-sm transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi Akun Stan...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Masuk ke Layar Dapur Stan</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Akses terproteksi khusus pengelola resmi tenant Sentra SBC Food. Hubungi Admin BLU jika membutuhkan reset akun stan.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col pb-20">
      {/* Top Navbar strictly for Authenticated Tenant */}
      <header className="sticky top-0 z-40 bg-blue-950 text-white border-b border-blue-900 shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center border border-blue-800 shrink-0">
                <ChefHat className="w-5 h-5 text-blue-200" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-sm sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
                    Kitchen Display SBC
                  </h1>
                  <span className="text-[10px] font-bold bg-blue-800 text-blue-200 px-1.5 sm:px-2 py-0.5 rounded border border-blue-700 whitespace-nowrap shrink-0">
                    DAPUR STAN
                  </span>
                </div>
                <p className="text-[11px] text-blue-200 truncate">
                  Terautentikasi: <strong>{currentUser.tenantName}</strong> ({currentUser.location})
                </p>
              </div>
            </div>

            {/* Mobile Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="sm:hidden px-2.5 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-rose-200 hover:text-white border border-rose-700 text-[11px] font-bold transition cursor-pointer flex items-center gap-1 shrink-0"
              title="Keluar dari Akun Stan"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-900/80 sm:pt-0 sm:border-t-0 sm:flex sm:items-center sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  await unlockKitchenAudio(true);
                  setAudioUnlocked(true);
                  playKitchenChime(
                    'test',
                    'Oke, suara asisten dapur sudah aktif ya!'
                  );
                  showToast('Suara asisten dapur aktif.');
                } else {
                  stopKitchenSpeech();
                  showToast('Suara bel dapur dibisukan.');
                }
              }}
              className={`px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${soundEnabled
                  ? 'bg-blue-900 border-blue-700 text-blue-100 hover:bg-blue-800'
                  : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-white'
                }`}
              title={soundEnabled ? 'Suara Aktif (Klik untuk bisukan)' : 'Suara Bisu (Klik untuk aktifkan)'}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span>{soundEnabled ? 'Suara On' : 'Suara Bisu'}</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await unlockKitchenAudio(true);
                setAudioUnlocked(true);
                setSoundEnabled(true);
                const latestRealOrder = tenantOrdersList[0];
                if (latestRealOrder) {
                  const realSpeech = buildIncomingOrderSpeech(
                    latestRealOrder.customerName,
                    latestRealOrder.tableNumber,
                    latestRealOrder.subOrder.items
                  );
                  playKitchenChime('test', realSpeech);
                  showToast(`Memutar suara pesanan ${latestRealOrder.customerName}...`);
                } else {
                  const sampleMenu1 = tenantMenu[0]?.name || 'Ayam Geprek Sambal Korek';
                  const sampleMenu2 = tenantMenu[1]?.name || 'Es Teh Manis';
                  const sampleSpeech = buildIncomingOrderSpeech(
                    'Nadhin',
                    '04',
                    [
                      { menuName: sampleMenu1, quantity: 1, notes: 'sambal dipisah' },
                      { menuName: sampleMenu2, quantity: 1 },
                    ]
                  );
                  playKitchenChime('test', sampleSpeech);
                  showToast('Memutar contoh suara pesanan masuk...');
                }
              }}
              className="px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Uji Contoh Suara Pesanan Masuk"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Tes Suara</span>
              <span className="hidden sm:inline">Tes</span>
            </button>

            <button
              type="button"
              onClick={openHoursEditor}
              className="px-2.5 py-2 sm:py-1.5 rounded-lg text-xs font-bold border border-blue-700 bg-blue-900/90 hover:bg-blue-800 text-amber-200 transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
              title="Ubah Jam Buka & Tutup Stan"
            >
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                {activeOperatingHours.openTime}–{activeOperatingHours.closeTime}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                const savedHours = getTenantOperatingHours(currentUser.tenantId);
                setOpenScheduleMode(savedHours.mode);
                setCustomOpenTime(savedHours.openTime);
                setCustomCloseTime(savedHours.closeTime);
                setStallCloseReason('');
                setConfirmStallToggleOpen(true);
              }}
              className={`px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${isStallOpen
                  ? 'bg-emerald-900/60 border-emerald-500 text-emerald-200'
                  : 'bg-rose-900/60 border-rose-500 text-rose-200'
                }`}
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${isStallOpen ? 'bg-emerald-400' : 'bg-rose-400'}`} />
              <span>{isStallOpen ? 'Stan Buka' : 'Stan Tutup'}</span>
            </button>

            {/* Desktop Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="hidden sm:flex px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-rose-200 hover:text-white border border-rose-700 text-xs font-bold transition cursor-pointer items-center gap-1.5 whitespace-nowrap"
              title="Keluar dari Akun Stan"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto w-full px-3 sm:px-4 py-3.5 sm:py-4 space-y-3.5 sm:space-y-4">
        {/* Cloud Realtime Sync Alert if RLS Policies Missing */}
        {syncStatus === 'needs_policy' && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-3 rounded-lg text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong className="block">Kebijakan Akses RLS Supabase Belum Aktif</strong>
              <span>
                Jalankan bagian kebijakan <code>CREATE POLICY</code> dari file <code>supabase/schema.sql</code> di SQL Editor Supabase agar pesanan antar perangkat tersinkron real-time.
              </span>
            </div>
          </div>
        )}

        {/* Browser Audio Unlock / Pending Announcement Banner */}
        {soundEnabled && (!audioUnlocked || pendingAudioOrder) && (
          <button
            type="button"
            onClick={async () => {
              await unlockKitchenAudio(true);
              setAudioUnlocked(true);
              const queued = pendingSpeechRef.current || pendingAudioOrder;
              if (queued) {
                playKitchenChime(queued.kind, queued.speech, () => {
                  markOrderAnnounced(currentUser.tenantId, queued.orderId);
                  if (pendingSpeechRef.current?.orderId === queued.orderId) {
                    pendingSpeechRef.current = null;
                  }
                  setPendingAudioOrder(null);
                });
                showToast(queued.toast);
              } else {
                playKitchenChime('test', `Speaker dapur ${currentUser.tenantName} aktif!`);
                showToast('Speaker dapur aktif dan siap berbunyi otomatis.');
              }
            }}
            className="w-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 px-4 py-2.5 rounded-lg text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer shadow-2xs"
          >
            <div className="flex items-center gap-2 text-left">
              <Volume2 className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                {pendingAudioOrder
                  ? 'Ada pesanan LUNAS baru menunggu dibacakan — Klik di sini sekali agar speaker aktif & langsung bersuara.'
                  : <>Browser menahan audio setelah refresh — <strong>Klik di sini sekali</strong> agar suara pesanan baru otomatis berbunyi.</>}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded bg-amber-900 text-white text-[11px] font-extrabold shrink-0">
              {pendingAudioOrder ? 'Putar Suara' : 'Aktifkan Audio'}
            </span>
          </button>
        )}

        {/* Live Toast Alert */}
        {toastMessage && (
          <div className="bg-blue-900 text-white px-4 py-2.5 rounded-lg shadow-md border border-blue-700 flex items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage('')}
              className="text-blue-200 hover:text-white text-xs font-bold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Closed Stall Notice */}
        {!isStallOpen && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 px-4 py-3 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                Stan Anda berstatus TUTUP. Mahasiswa tidak dapat memesan menu dari {currentUser.tenantName} sampai stan dibuka kembali.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const savedHours = getTenantOperatingHours(currentUser.tenantId);
                setOpenScheduleMode(savedHours.mode);
                setCustomOpenTime(savedHours.openTime);
                setCustomCloseTime(savedHours.closeTime);
                setStallCloseReason('');
                setConfirmStallToggleOpen(true);
              }}
              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-md font-bold text-xs shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Buka Stan Sekarang
            </button>
          </div>
        )}

        {/* Isolated Stall Banner */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-xl p-3.5 sm:p-5 border border-blue-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap mb-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-800/80 text-blue-200 text-[11px] sm:text-xs font-bold border border-blue-700">
                <Store className="w-3.5 h-3.5 text-blue-300" />
                <span>{currentUser.location}</span>
              </div>
              {isStallOpen && (
                <button
                  type="button"
                  onClick={openHoursEditor}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-900/90 hover:bg-blue-800 text-amber-200 text-[11px] font-bold border border-blue-700 transition cursor-pointer"
                  title="Klik untuk mengubah jam buka/tutup stan"
                >
                  <Clock className="w-3 h-3 text-amber-300" />
                  <span>
                    Buka: {activeOperatingHours.openTime} – {activeOperatingHours.closeTime} WIB
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[10px] text-white/90 bg-white/15 px-1.5 py-0.2 rounded">
                    <Pencil className="w-2.5 h-2.5" />
                    Ubah
                  </span>
                </button>
              )}
            </div>
            <h2 className="text-base sm:text-2xl font-black text-white flex items-center gap-2">
              <span>{displayAvatar}</span>
              <span>Layar Dapur: {currentUser.tenantName}</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-blue-200 mt-0.5 leading-relaxed">
              Data pesanan, stok menu, dan omzet di halaman ini terenkripsi khusus untuk stan Anda.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3">
            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-2.5 sm:px-4 py-2 sm:py-2.5 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                Total Porsi Terjual
              </span>
              <span className="text-base sm:text-xl font-black text-white">
                {totalPortions} Porsi
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-2.5 sm:px-4 py-2 sm:py-2.5 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                Omzet Lunas Sesi Ini
              </span>
              <span className="text-base sm:text-xl font-black text-emerald-300">
                {formatRupiah(totalPaidRevenue)}
              </span>
            </div>
          </div>
        </div>

        {/* Main View Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2 bg-white p-1 sm:p-1.5 rounded-lg border border-slate-300 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('antrean')}
            className={`py-2 px-1 sm:px-4 rounded-md text-[11px] sm:text-sm font-bold transition cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center ${activeTab === 'antrean'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <Utensils className="w-4 h-4 shrink-0" />
            <span className="leading-tight">Antrean Dapur</span>
            {activeOrdersCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'antrean' ? 'bg-amber-400 text-blue-950' : 'bg-blue-100 text-blue-900'
                  }`}
              >
                {activeOrdersCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('stok')}
            className={`py-2 px-1 sm:px-4 rounded-md text-[11px] sm:text-sm font-bold transition cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center ${activeTab === 'stok'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <PackageCheck className="w-4 h-4 shrink-0" />
            <span className="leading-tight">Stok Menu</span>
            {soldOutCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                {soldOutCount} Habis
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('omzet')}
            className={`py-2 px-1 sm:px-4 rounded-md text-[11px] sm:text-sm font-bold transition cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center ${activeTab === 'omzet'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span className="leading-tight">Rekap Omzet</span>
          </button>
        </div>

        {/* TAB 1: ANTREAN DAPUR */}
        {activeTab === 'antrean' && (
          <div className="space-y-3.5 sm:space-y-4">
            {/* Filter Status Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold border transition cursor-pointer ${statusFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
              >
                Semua ({tenantOrdersList.length})
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('antri')}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${statusFilter === 'antri'
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Perlu Dimasak</span>
                {countAntri > 0 && (
                  <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black flex items-center justify-center">
                    {countAntri}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('dimasak')}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${statusFilter === 'dimasak'
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Sedang Dimasak</span>
                {countDimasak > 0 && (
                  <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-blue-100 text-blue-900 text-[10px] font-black flex items-center justify-center">
                    {countDimasak}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('siap')}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${statusFilter === 'siap'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Siap Diambil</span>
                {countSiap > 0 && (
                  <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black flex items-center justify-center">
                    {countSiap}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('selesai')}
                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold border transition cursor-pointer ${statusFilter === 'selesai'
                    ? 'bg-slate-700 text-white border-slate-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
              >
                Selesai ({countSelesai})
              </button>
            </div>

            {/* Alert banner when paid orders sit >= 5 mins unexecuted */}
            {overdueUnexecutedOrders.length > 0 && (
              <div className="bg-red-50 border border-red-300 text-red-900 px-3.5 py-2.5 rounded-lg text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>
                    Ada <strong>{overdueUnexecutedOrders.length} pesanan lunas</strong> menunggu &ge; 5 menit dan belum dimasak — alarm pengingat otomatis berbunyi ulang setiap 5 menit.
                  </span>
                </div>
              </div>
            )}

            {/* Info notice when unpaid cash orders exist */}
            {tenantOrdersList.some((o) => o.paymentStatus === 'menunggu_pembayaran') && (
              <div className="bg-blue-50 border border-blue-200 text-blue-900 px-3.5 py-2 rounded-lg text-xs flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                <span>
                  Pesanan berstatus <strong>BELUM BAYAR KASIR</strong> terkunci dulu — notifikasi suara dapur otomatis berbunyi begitu pembayaran diverifikasi <strong>LUNAS</strong>.
                </span>
              </div>
            )}

            {/* Order Ticket Cards Grid */}
            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-lg border border-slate-300 p-12 text-center shadow-xs">
                <Utensils className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  Belum Ada Tiket Pesanan Masuk
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Saat ada mahasiswa yang memesan menu dari {currentUser.tenantName}, tiket dapur dan bunyi notifikasi akan otomatis muncul di layar ini.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOrders.map((ord) => {
                  const sub = ord.subOrder;
                  const isPaid = ord.paymentStatus === 'lunas';
                  const elapsedMins = getElapsedMinutes(
                    ord.createdAtTimestamp,
                    ord.createdAt,
                    nowMs
                  );
                  const isLongWait = sub.status !== 'selesai' && elapsedMins >= 10;
                  const isMediumWait = sub.status !== 'selesai' && elapsedMins >= 5 && elapsedMins < 10;

                  return (
                    <div
                      key={`${ord.orderId}-${sub.tenantId}`}
                      className={`bg-white rounded-lg border-2 shadow-xs flex flex-col justify-between overflow-hidden transition ${!isPaid && sub.status === 'antri'
                          ? 'border-rose-400'
                          : sub.status === 'siap'
                            ? 'border-emerald-500 bg-emerald-50/20'
                            : sub.status === 'dimasak'
                              ? 'border-blue-700'
                              : sub.status === 'selesai'
                                ? 'border-slate-300 opacity-75'
                                : 'border-amber-400'
                        }`}
                    >
                      {/* Ticket Header */}
                      <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-mono font-bold text-slate-700">
                              {ord.orderId}
                            </span>
                            <span className="text-[11px] text-slate-400">• {ord.createdAt}</span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 mt-0.5">
                            {ord.customerName}
                          </h4>
                          {sub.status !== 'selesai' && (
                            <div className="mt-1.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded border ${isLongWait
                                    ? 'bg-red-100 text-red-700 border-red-300'
                                    : isMediumWait
                                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                                      : 'bg-blue-50 text-blue-800 border-blue-200'
                                  }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>
                                  {elapsedMins === 0
                                    ? 'Baru masuk'
                                    : isLongWait
                                      ? `Prioritas (${elapsedMins} mnt ${sub.status === 'antri' ? 'belum dimasak' : sub.status === 'dimasak' ? 'dimasak' : 'siap ambil'})`
                                      : `${elapsedMins} mnt ${sub.status === 'antri' ? 'antre' : sub.status === 'dimasak' ? 'dimasak' : 'siap ambil'}`}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Table Badge + Read Aloud Button */}
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className="inline-block bg-blue-950 text-white font-black text-sm px-3 py-1 rounded shadow-xs tracking-wide">
                            {formatTableLabel(ord.tableNumber)}
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await unlockKitchenAudio(true);
                              setAudioUnlocked(true);
                              markOrderAnnounced(currentUser.tenantId, ord.orderId);
                              if (pendingSpeechRef.current?.orderId === ord.orderId) {
                                pendingSpeechRef.current = null;
                                setPendingAudioOrder(null);
                              }
                              const speech = buildIncomingOrderSpeech(
                                ord.customerName,
                                ord.tableNumber,
                                sub.items
                              );
                              playKitchenChime('new_order', speech);
                              showToast(
                                `Membacakan pesanan ${ord.customerName} (${formatTableLabel(ord.tableNumber)})...`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-[10px] font-bold transition cursor-pointer"
                            title="Bacakan detail pesanan ini"
                          >
                            <Volume2 className="w-3 h-3" />
                            <span>Bacakan</span>
                          </button>
                        </div>
                      </div>

                      {/* Meta: Table & Payment Status */}
                      <div className="px-3.5 py-2 bg-slate-100/60 border-b border-slate-200 flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-1 font-bold text-slate-800">
                          <MapPin className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                          <span>
                            {ord.tableNumber === 'Takeaway' ? 'Bungkus (Takeaway)' : `Meja ${ord.tableNumber}`}
                          </span>
                        </div>

                        <div>
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              <span>
                                {ord.paymentMethod === 'qris' ? 'LUNAS (QRIS)' : 'LUNAS (TUNAI)'}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black text-red-700 bg-red-100 px-2 py-0.5 rounded border border-red-200">
                              <Lock className="w-3 h-3 text-red-600" />
                              <span>BELUM BAYAR KASIR</span>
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

                        {/* Payment Lock Gate for Unpaid Cash Orders */}
                        {sub.status === 'antri' && !isPaid && (
                          <div className="space-y-2">
                            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700 font-semibold flex items-start gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                              <span>
                                Pesanan Tunai dikunci. Jangan dimasak sebelum pembayaran diverifikasi lunas oleh Kasir Sentral BLU.
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled
                              className="w-full py-2.5 bg-slate-200 text-slate-500 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-not-allowed"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Terkunci — Menunggu Kasir BLU</span>
                            </button>
                          </div>
                        )}

                        {sub.status === 'antri' && isPaid && (
                          <button
                            type="button"
                            onClick={() => {
                              markOrderAnnounced(currentUser.tenantId, ord.orderId);
                              if (pendingSpeechRef.current?.orderId === ord.orderId) {
                                pendingSpeechRef.current = null;
                                setPendingAudioOrder(null);
                              }
                              updateTenantOrderStatus(ord.orderId, sub.tenantId, 'dimasak');
                            }}
                            className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Flame className="w-4 h-4 text-amber-300" />
                            <span>Mulai Masak Sekarang</span>
                          </button>
                        )}

                        {sub.status === 'dimasak' && (
                          <button
                            type="button"
                            onClick={() => {
                              updateTenantOrderStatus(ord.orderId, sub.tenantId, 'siap');
                              if (soundEnabled) {
                                const speech = buildReadyCallSpeech(
                                  ord.tableNumber,
                                  ord.customerName,
                                  sub.items
                                );
                                playKitchenChime('call_queue', speech);
                              }
                              showToast(
                                `Memanggil ${formatTableLabel(ord.tableNumber)} (${ord.customerName}) — Pesanan siap diambil!`
                              );
                            }}
                            className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Bell className="w-4 h-4" />
                            <span>Makanan Siap (Panggil Pemesan)</span>
                          </button>
                        )}

                        {sub.status === 'siap' && (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => {
                                const speech = buildReadyCallSpeech(
                                  ord.tableNumber,
                                  ord.customerName,
                                  sub.items
                                );
                                playKitchenChime('call_queue', speech);
                                showToast(
                                  `Panggilan ulang suara untuk ${formatTableLabel(ord.tableNumber)} (${ord.customerName}).`
                                );
                              }}
                              className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Panggil Ulang Suara ({formatTableLabel(ord.tableNumber)})</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => updateTenantOrderStatus(ord.orderId, sub.tenantId, 'selesai')}
                              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              <span>Sudah Diambil Mahasiswa</span>
                            </button>
                          </div>
                        )}

                        {sub.status === 'selesai' && (
                          <div className="text-center py-1.5 text-xs font-bold text-slate-500 bg-slate-200 rounded">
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
        )}

        {/* TAB 2: KELOLA STOK MENU (SYNCED TO STUDENT PORTAL & DB) */}
        {activeTab === 'stok' && (
          <div className="space-y-4">
            {/* Inventory Summary Cards */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="bg-white rounded-lg p-3.5 border border-slate-300 shadow-xs">
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Total Menu
                </span>
                <p className="text-lg sm:text-2xl font-black text-blue-950 mt-0.5">
                  {tenantMenu.length}
                </p>
                <span className="text-[11px] text-slate-500 hidden sm:block">
                  Terdaftar di database stan
                </span>
              </div>

              <div className="bg-white rounded-lg p-3.5 border border-emerald-200 shadow-xs">
                <span className="text-[10px] sm:text-xs font-bold text-emerald-700 uppercase tracking-wider block">
                  Tersedia
                </span>
                <p className="text-lg sm:text-2xl font-black text-emerald-700 mt-0.5">
                  {tenantMenu.length - soldOutCount}
                </p>
                <span className="text-[11px] text-slate-500 hidden sm:block">
                  Dapat dipesan mahasiswa
                </span>
              </div>

              <div className="bg-white rounded-lg p-3.5 border border-rose-200 shadow-xs">
                <span className="text-[10px] sm:text-xs font-bold text-rose-700 uppercase tracking-wider block">
                  Stok Habis
                </span>
                <p className="text-lg sm:text-2xl font-black text-rose-600 mt-0.5">
                  {soldOutCount}
                </p>
                <span className="text-[11px] text-slate-500 hidden sm:block">
                  Otomatis terkunci di katalog
                </span>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Kontrol Stok, Harga &amp; Ketersediaan Menu ({currentUser.tenantName})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Setiap perubahan stok atau harga memerlukan konfirmasi pop-up dan langsung tersinkron real-time ke portal mahasiswa &amp; kasir.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setAddMenuName('');
                      setAddMenuPrice('');
                      setAddMenuCategory('makanan');
                      setAddMenuDesc('');
                      setAddMenuImageUrl('');
                      setAddMenuError('');
                      setAddMenuModalOpen(true);
                    }}
                    className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Menu</span>
                  </button>

                  {soldOutCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setConfirmBulkRestoreOpen(true)}
                      className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Pulihkan Semua ({soldOutCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Category / Stock Filters */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stockSearchQuery}
                    onChange={(e) => setStockSearchQuery(e.target.value)}
                    placeholder="Cari nama atau deskripsi menu..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'makanan', label: 'Makanan' },
                      { id: 'minuman', label: 'Minuman' },
                      { id: 'snack', label: 'Camilan' },
                      { id: 'habis', label: `Habis (${soldOutCount})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStockFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                        stockFilter === f.id
                          ? f.id === 'habis'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-blue-900 text-white border-blue-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTenantMenu.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-300 rounded-lg bg-slate-50">
                  <p className="text-xs font-bold text-slate-600">
                    Tidak ada menu yang cocok dengan filter saat ini.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredTenantMenu.map((m) => {
                    const isSoldOut = soldOutMenuIds.includes(m.id);
                    return (
                      <div
                        key={m.id}
                        className={`border p-3 rounded-lg flex items-center justify-between gap-3 transition ${
                          isSoldOut
                            ? 'border-rose-200 bg-rose-50/60'
                            : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-slate-200 border border-slate-300 shrink-0">
                            <img
                              src={m.imageUrl}
                              alt={m.name}
                              className={`w-full h-full object-cover ${isSoldOut ? 'grayscale opacity-70' : ''}`}
                            />
                            {isSoldOut && (
                              <span className="absolute inset-x-0 bottom-0 bg-rose-700/90 text-white text-[9px] font-black text-center py-0.5">
                                HABIS
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              {m.category}
                            </span>
                            <h5
                              className={`text-xs sm:text-sm font-bold truncate ${
                                isSoldOut ? 'text-slate-500 line-through' : 'text-slate-900'
                              }`}
                            >
                              {m.name}
                            </h5>
                            <span className="text-xs font-extrabold text-blue-950">
                              {formatRupiah(m.price)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMenuTarget(m);
                              setEditMenuName(m.name);
                              setEditMenuPrice(formatThousandsInput(String(m.price)));
                              setEditMenuCategory(m.category);
                              setEditMenuDesc(m.description);
                              setEditMenuError('');
                            }}
                            className="p-2 rounded-lg text-xs font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                            title="Ubah nama, harga, atau deskripsi menu"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setStockReasonInput('');
                              setStockConfirmTarget({
                                menu: m,
                                nextSoldOut: !isSoldOut,
                              });
                            }}
                            className={`px-3 py-2 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                              isSoldOut
                                ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                                : 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300'
                            }`}
                          >
                            {isSoldOut ? (
                              <>
                                <PackageX className="w-3.5 h-3.5" />
                                <span>Habis</span>
                              </>
                            ) : (
                              <>
                                <PackageCheck className="w-3.5 h-3.5" />
                                <span>Tersedia</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Session Stock & Operational Audit Log */}
            <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-blue-900" />
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                      Log Aktivitas Perubahan Stok &amp; Status Stan
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Jejak audit perubahan menu &amp; jam operasional stan oleh petugas dapur.
                    </p>
                  </div>
                </div>
                {stockActivityLog.length > 0 && (
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {stockActivityLog.length} Catatan
                  </span>
                )}
              </div>

              {stockActivityLog.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  Belum ada aktivitas perubahan stok atau status stan pada sesi ini.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {stockActivityLog.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded border shrink-0 ${
                            log.action === 'STOK HABIS' || log.action === 'TUTUP STAN'
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : log.action === 'EDIT MENU'
                                ? 'bg-blue-100 text-blue-900 border-blue-200'
                                : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {log.action}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{log.targetName}</p>
                          {log.note && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Keterangan: {log.note}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">
                        {log.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: REKAP OMZET & MENU TERLARIS */}
        {activeTab === 'omzet' && (
          <div className="space-y-4">
            {/* Revenue Breakdown Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Lunas via QRIS
                  </span>
                  <QrCode className="w-4 h-4 text-blue-900" />
                </div>
                <p className="text-xl font-black text-blue-950">
                  {formatRupiah(qrisRevenue)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Masuk otomatis ke rekening sentral BLU
                </span>
              </div>

              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Tunai Kasir (Lunas)
                  </span>
                  <Banknote className="w-4 h-4 text-emerald-700" />
                </div>
                <p className="text-xl font-black text-emerald-700">
                  {formatRupiah(cashPaidRevenue)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Sudah diverifikasi bayar di kasir
                </span>
              </div>

              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Menunggu Bayar Kasir
                  </span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-xl font-black text-amber-600">
                  {formatRupiah(cashPendingRevenue)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Belum terverifikasi (belum masuk omzet bersih)
                </span>
              </div>
            </div>

            {/* Summary & Top Selling Menus */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Menu Terlaris Sesi Ini
                    </h3>
                    <p className="text-xs text-slate-500">
                      Urutan menu paling diminati mahasiswa di {currentUser.tenantName}.
                    </p>
                  </div>
                </div>

                {topSellingMenus.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Belum ada data penjualan menu pada sesi ini.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {topSellingMenus.map((item, idx) => (
                      <div
                        key={item.menuId}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-blue-900 text-white text-xs font-black flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {item.menuName}
                            </p>
                            <span className="text-[11px] text-slate-500">
                              {item.quantity} porsi terjual
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-black text-blue-950 shrink-0">
                          {formatRupiah(item.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="border-b border-slate-200 pb-2.5">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Ringkasan Tutup Kas Harian
                    </h3>
                    <p className="text-xs text-slate-500">
                      Laporan ringkas transaksi untuk pencocokan setoran akhir hari.
                    </p>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-600">Total Pesanan Masuk</span>
                      <strong className="text-slate-900">{tenantOrdersList.length} Transaksi</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-600">Pesanan Selesai Diambil</span>
                      <strong className="text-emerald-700">{countSelesai} Transaksi</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-600">Pesanan Masih Diproses</span>
                      <strong className="text-amber-700">{activeOrdersCount} Transaksi</strong>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-600">Total Potensi Kotor</span>
                      <strong className="text-slate-900">{formatRupiah(totalRevenue)}</strong>
                    </div>
                    <div className="flex justify-between py-1.5 text-sm">
                      <span className="font-bold text-blue-950">Total Omzet Lunas</span>
                      <strong className="font-black text-emerald-700">{formatRupiah(totalPaidRevenue)}</strong>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopyRecap}
                  className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {copiedRecap ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      <span>Ringkasan Tersalin ke Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-4 h-4" />
                      <span>Salin Rekap Laporan Harian</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* POP-UP MODAL 1: KONFIRMASI PERUBAHAN STATUS STOK MENU */}
      {stockConfirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div
              className={`p-4 border-b flex items-center justify-between ${
                stockConfirmTarget.nextSoldOut
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-2">
                {stockConfirmTarget.nextSoldOut ? (
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                ) : (
                  <PackageCheck className="w-5 h-5 text-emerald-600" />
                )}
                <h3 className="text-sm font-black">
                  {stockConfirmTarget.nextSoldOut
                    ? 'Konfirmasi Tandai Menu Habis'
                    : 'Konfirmasi Aktifkan Menu Kembali'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStockConfirmTarget(null)}
                className="p-1 rounded-md hover:bg-black/5 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <img
                  src={stockConfirmTarget.menu.imageUrl}
                  alt={stockConfirmTarget.menu.name}
                  className="w-14 h-14 rounded-lg object-cover border border-slate-300 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {stockConfirmTarget.menu.category}
                  </span>
                  <h4 className="text-sm font-extrabold text-slate-900 truncate">
                    {stockConfirmTarget.menu.name}
                  </h4>
                  <p className="text-xs font-bold text-blue-900">
                    {formatRupiah(stockConfirmTarget.menu.price)}
                  </p>
                </div>
              </div>

              <div
                className={`p-3 rounded-lg border text-xs leading-relaxed ${
                  stockConfirmTarget.nextSoldOut
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-blue-50 border-blue-200 text-blue-950'
                }`}
              >
                {stockConfirmTarget.nextSoldOut ? (
                  <span>
                    Setelah dikonfirmasi, menu ini akan langsung terkunci dan berlabel <strong>&ldquo;Stok Habis&rdquo;</strong> di aplikasi pemesanan mahasiswa serta loket Walk-In kasir secara real-time.
                  </span>
                ) : (
                  <span>
                    Menu ini akan kembali berstatus <strong>Tersedia</strong> dan dapat langsung dipesan kembali oleh mahasiswa.
                  </span>
                )}
              </div>

              {stockConfirmTarget.nextSoldOut && (
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Alasan Penonaktifan (Opsional untuk Log Dapur)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {['Bahan baku habis', 'Sedang restock dapur', 'Kuota hari ini habis'].map(
                      (reason) => (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setStockReasonInput(reason)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                            stockReasonInput === reason
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {reason}
                        </button>
                      )
                    )}
                  </div>
                  <input
                    type="text"
                    value={stockReasonInput}
                    onChange={(e) => setStockReasonInput(e.target.value)}
                    placeholder="Atau ketik keterangan lain..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                </div>
              )}
            </div>

            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setStockConfirmTarget(null)}
                className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = stockConfirmTarget;
                  toggleMenuAvailability(target.menu.id);
                  appendStockLog(
                    target.nextSoldOut ? 'STOK HABIS' : 'TERSEDIA',
                    target.menu.name,
                    target.nextSoldOut
                      ? stockReasonInput || 'Ditandai habis oleh dapur'
                      : 'Diaktifkan kembali tersedia'
                  );
                  showToast(
                    target.nextSoldOut
                      ? `${target.menu.name} ditandai STOK HABIS.`
                      : `${target.menu.name} kembali TERSEDIA.`
                  );
                  setStockConfirmTarget(null);
                  setStockReasonInput('');
                }}
                className={`flex-1 py-2.5 text-white font-extrabold text-xs rounded-lg shadow-xs transition cursor-pointer ${
                  stockConfirmTarget.nextSoldOut
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {stockConfirmTarget.nextSoldOut ? 'Ya, Tandai Habis' : 'Ya, Tandai Tersedia'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL 2: KONFIRMASI PULIHKAN SEMUA STOK */}
      {confirmBulkRestoreOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-blue-50 border-b border-blue-200 flex items-center justify-between">
              <div className="flex items-center gap-2 text-blue-950">
                <RotateCcw className="w-5 h-5 text-blue-700" />
                <h3 className="text-sm font-black">Pulihkan Seluruh Stok Menu?</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmBulkRestoreOpen(false)}
                className="p-1 rounded-md hover:bg-black/5 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-3 text-xs text-slate-700">
              <p>
                Terdapat <strong>{soldOutCount} menu</strong> di {currentUser.tenantName} yang saat ini berstatus <strong>Stok Habis</strong>.
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-36 overflow-y-auto space-y-1">
                {tenantMenu
                  .filter((m) => soldOutMenuIds.includes(m.id))
                  .map((m) => (
                    <div key={m.id} className="flex justify-between font-semibold text-slate-800">
                      <span>• {m.name}</span>
                      <span className="text-slate-500">{formatRupiah(m.price)}</span>
                    </div>
                  ))}
              </div>
              <p className="text-slate-500">
                Seluruh menu di atas akan langsung tersedia kembali di layar mahasiswa setelah dikonfirmasi.
              </p>
            </div>
            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulkRestoreOpen(false)}
                className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  resetTenantStock(tenantMenu.map((m) => m.id));
                  appendStockLog(
                    'PULIHKAN SEMUA',
                    `${soldOutCount} Menu ${currentUser.tenantName}`,
                    'Seluruh stok dikembalikan tersedia'
                  );
                  showToast('Semua menu stan kembali ditandai Tersedia.');
                  setConfirmBulkRestoreOpen(false);
                }}
                className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer"
              >
                Ya, Pulihkan Semua
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL 3: KONFIRMASI BUKA / TUTUP STAN */}
      {confirmStallToggleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div
              className={`p-4 border-b flex items-center justify-between ${
                isStallOpen
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              <div className="flex items-center gap-2">
                <Store
                  className={`w-5 h-5 ${isStallOpen ? 'text-rose-600' : 'text-emerald-600'}`}
                />
                <h3 className="text-sm font-black">
                  {isStallOpen
                    ? `Tutup Operasional ${currentUser.tenantName}?`
                    : `Buka Kembali ${currentUser.tenantName}?`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmStallToggleOpen(false)}
                className="p-1 rounded-md hover:bg-black/5 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-3 text-xs text-slate-700">
              <div
                className={`p-3 rounded-lg border leading-relaxed ${
                  isStallOpen
                    ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                    : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                }`}
              >
                {isStallOpen ? (
                  <span>
                    Jika ditutup, <strong>seluruh menu {currentUser.tenantName}</strong> akan terkunci sementara dan mahasiswa tidak dapat membuat pesanan baru sampai stan dibuka kembali.
                  </span>
                ) : (
                  <span>
                    Stan akan kembali berstatus <strong>BUKA</strong> sehingga mahasiswa dapat melihat dan memesan menu yang masih tersedia.
                  </span>
                )}
              </div>

              {isStallOpen ? (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Catatan Penutupan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={stallCloseReason}
                      onChange={(e) => setStallCloseReason(e.target.value)}
                      placeholder="Contoh: Istirahat sholat / Tutup harian..."
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                    />
                  </div>

                  <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
                    <div className="text-[11px] text-blue-950 leading-snug">
                      <span className="font-extrabold block">Cuma mau ganti jam buka/tutup?</span>
                      <span className="text-blue-700">
                        Saat ini: {activeOperatingHours.openTime} – {activeOperatingHours.closeTime} WIB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={openHoursEditor}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white font-bold text-[11px] shrink-0 cursor-pointer flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" />
                      <span>Ubah Jam</span>
                    </button>
                  </div>
                </div>
              ) : (
                <OperatingHoursSelector
                  openScheduleMode={openScheduleMode}
                  setOpenScheduleMode={setOpenScheduleMode}
                  customOpenTime={customOpenTime}
                  setCustomOpenTime={setCustomOpenTime}
                  customCloseTime={customCloseTime}
                  setCustomCloseTime={setCustomCloseTime}
                  label="Pilih Jam Buka Hari Ini:"
                />
              )}
            </div>
            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmStallToggleOpen(false)}
                className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!isStallOpen && openScheduleMode === 'custom' && customOpenTime >= customCloseTime}
                onClick={async () => {
                  const closing = isStallOpen;
                  if (!closing) {
                    const chosenHours =
                      openScheduleMode === 'biasa'
                        ? DEFAULT_OPERATING_HOURS
                        : {
                            mode: 'custom' as const,
                            openTime: customOpenTime,
                            closeTime: customCloseTime,
                          };
                    const res = await setTenantOperatingHours(currentUser.tenantId, chosenHours);
                    toggleTenantOpen(currentUser.tenantId);
                    appendStockLog(
                      'BUKA STAN',
                      currentUser.tenantName,
                      `Jam buka ${chosenHours.openTime} – ${chosenHours.closeTime} WIB (${
                        chosenHours.mode === 'biasa' ? 'Seperti Biasa' : 'Custom'
                      })`
                    );
                    if (!res.ok) {
                      showToast(
                        `${currentUser.tenantName} BUKA (${chosenHours.openTime} – ${chosenHours.closeTime} WIB), namun jam belum tersinkron ke server.`
                      );
                    } else {
                      showToast(
                        `${currentUser.tenantName} BUKA (${chosenHours.openTime} – ${chosenHours.closeTime} WIB).`
                      );
                    }
                  } else {
                    toggleTenantOpen(currentUser.tenantId);
                    appendStockLog(
                      'TUTUP STAN',
                      currentUser.tenantName,
                      stallCloseReason || 'Stan ditutup sementara oleh pengelola'
                    );
                    showToast(`${currentUser.tenantName} ditandai TUTUP di layar mahasiswa.`);
                  }
                  setConfirmStallToggleOpen(false);
                }}
                className={`flex-1 py-2.5 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isStallOpen ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isStallOpen ? 'Ya, Tutup Stan' : 'Ya, Buka Stan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL 4: EDIT MENU & HARGA KE DATABASE */}
      {editingMenuTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Ubah Detail &amp; Harga Menu</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMenuTarget(null)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEditMenuError('');
                const cleanName = editMenuName.trim();
                const parsedPrice = Number(editMenuPrice.replace(/\D/g, ''));
                if (!cleanName) {
                  setEditMenuError('Nama menu wajib diisi.');
                  return;
                }
                if (!parsedPrice || parsedPrice < 500) {
                  setEditMenuError('Masukkan harga valid minimal Rp 500.');
                  return;
                }

                setIsSavingMenuEdit(true);
                const ok = await updateMenuDetails(editingMenuTarget.id, {
                  name: cleanName,
                  price: parsedPrice,
                  description: editMenuDesc.trim() || editingMenuTarget.description,
                  category: editMenuCategory,
                });
                setIsSavingMenuEdit(false);

                if (ok) {
                  appendStockLog(
                    'EDIT MENU',
                    cleanName,
                    `Harga ${formatRupiah(parsedPrice)} • Kategori ${editMenuCategory}`
                  );
                  showToast(`Menu "${cleanName}" berhasil disimpan ke database!`);
                  setEditingMenuTarget(null);
                } else {
                  setEditMenuError('Gagal menyimpan perubahan ke server. Coba lagi.');
                }
              }}
              className="p-4 sm:p-5 space-y-3.5"
            >
              {editMenuError && (
                <div className="p-2.5 bg-red-50 border border-red-300 rounded-lg text-xs font-semibold text-red-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editMenuError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Nama Menu
                </label>
                <input
                  type="text"
                  value={editMenuName}
                  onChange={(e) => setEditMenuName(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Harga (Rp)
                  </label>
                  <RupiahPriceInput
                    value={editMenuPrice}
                    onChange={setEditMenuPrice}
                    placeholder="10.000"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kategori
                  </label>
                  <select
                    value={editMenuCategory}
                    onChange={(e) =>
                      setEditMenuCategory(e.target.value as 'makanan' | 'minuman' | 'snack')
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-semibold"
                  >
                    <option value="makanan">Makanan</option>
                    <option value="minuman">Minuman</option>
                    <option value="snack">Camilan / Snack</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  value={editMenuDesc}
                  onChange={(e) => setEditMenuDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMenuTarget(null)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingMenuEdit}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isSavingMenuEdit ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan ke Database</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* POP-UP MODAL 5: UBAH JAM OPERASIONAL STAN REAL-TIME */}
      {editHoursModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Atur Jam Buka &amp; Tutup Stan</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditHoursModalOpen(false)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 text-xs text-slate-700">
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-950 leading-relaxed">
                Perubahan jam operasional langsung tampil di halaman mahasiswa untuk{' '}
                <strong>{currentUser.tenantName}</strong> secara real-time.
              </div>

              <OperatingHoursSelector
                openScheduleMode={openScheduleMode}
                setOpenScheduleMode={setOpenScheduleMode}
                customOpenTime={customOpenTime}
                setCustomOpenTime={setCustomOpenTime}
                customCloseTime={customCloseTime}
                setCustomCloseTime={setCustomCloseTime}
                label="Pilih Jadwal Operasional Baru:"
              />
            </div>

            <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => setEditHoursModalOpen(false)}
                className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  isSavingHours ||
                  (openScheduleMode === 'custom' && customOpenTime >= customCloseTime)
                }
                onClick={async () => {
                  setIsSavingHours(true);
                  const chosenHours =
                    openScheduleMode === 'biasa'
                      ? DEFAULT_OPERATING_HOURS
                      : {
                          mode: 'custom' as const,
                          openTime: customOpenTime,
                          closeTime: customCloseTime,
                        };
                  const res = await setTenantOperatingHours(currentUser.tenantId, chosenHours);
                  setIsSavingHours(false);
                  appendStockLog(
                    'UBAH JAM',
                    currentUser.tenantName,
                    `${chosenHours.openTime} – ${chosenHours.closeTime} WIB (${
                      chosenHours.mode === 'biasa' ? 'Seperti Biasa' : 'Custom'
                    })`
                  );
                  setEditHoursModalOpen(false);
                  if (!res.ok) {
                    showToast(
                      `Jam diperbarui di perangkat ini (${chosenHours.openTime} – ${chosenHours.closeTime} WIB), namun sinkronisasi server belum selesai.`
                    );
                  } else {
                    showToast(
                      `Jam buka ${currentUser.tenantName} diubah ke ${chosenHours.openTime} – ${chosenHours.closeTime} WIB dan langsung sinkron.`
                    );
                  }
                }}
                className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavingHours ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Simpan Jam Baru</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* POP-UP MODAL 6: TAMBAH MENU BARU KE DATABASE */}
      {addMenuModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Tambah Menu Baru ({currentUser.tenantName})</h3>
              </div>
              <button
                type="button"
                onClick={() => setAddMenuModalOpen(false)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAddMenuError('');
                const cleanName = addMenuName.trim();
                const parsedPrice = Number(addMenuPrice.replace(/\D/g, ''));
                if (!cleanName) {
                  setAddMenuError('Nama menu wajib diisi.');
                  return;
                }
                if (!parsedPrice || parsedPrice < 500) {
                  setAddMenuError('Masukkan harga valid minimal Rp 500.');
                  return;
                }
                const finalImageUrl =
                  addMenuImageUrl.trim() || createNeutralMenuPlaceholder(addMenuCategory);

                setIsSavingNewMenu(true);
                const res = await addMenuItem({
                  tenantId: currentUser.tenantId,
                  tenantName: currentUser.tenantName,
                  name: cleanName,
                  price: parsedPrice,
                  category: addMenuCategory,
                  description: addMenuDesc,
                  imageUrl: finalImageUrl,
                });
                setIsSavingNewMenu(false);

                if (res.ok) {
                  appendStockLog(
                    'TAMBAH MENU',
                    cleanName,
                    `${formatRupiah(parsedPrice)} • ${addMenuCategory}`
                  );
                  showToast(`Menu baru "${cleanName}" berhasil ditambahkan dan langsung tampil di katalog.`);
                  setAddMenuModalOpen(false);
                } else {
                  setAddMenuError(res.error || 'Gagal menyimpan menu baru ke server. Coba lagi.');
                }
              }}
              className="p-4 sm:p-5 space-y-3 overflow-y-auto"
            >
              {addMenuError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {addMenuError}
                </div>
              )}

              {/* Photo preview & easy phone gallery upload */}
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                {addMenuImageUrl.trim() ? (
                  <img
                    src={addMenuImageUrl.trim()}
                    alt="Preview foto menu"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400 shrink-0">
                    <ImagePlus className="w-5 h-5" />
                    <span className="text-[9px] font-bold mt-0.5">Kosong</span>
                  </div>
                )}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <span className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                    Foto Menu (Opsional)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 text-xs font-bold cursor-pointer transition">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{addMenuImageUrl ? 'Ganti Foto' : 'Pilih Foto dari HP'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            const compressed = await resizeMenuImageToDataUrl(file);
                            setAddMenuImageUrl(compressed);
                            setAddMenuError('');
                          } catch (err) {
                            setAddMenuError(
                              err instanceof Error ? err.message : 'Gagal memproses foto menu.'
                            );
                          }
                        }}
                      />
                    </label>
                    {addMenuImageUrl && (
                      <button
                        type="button"
                        onClick={() => setAddMenuImageUrl('')}
                        className="px-2 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">
                    {addMenuImageUrl
                      ? 'Foto menu siap disimpan ke database bersama data menu.'
                      : 'Belum ada foto dipilih. Unggah dari galeri/kamera atau simpan tanpa foto.'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Nama Menu
                </label>
                <input
                  type="text"
                  value={addMenuName}
                  onChange={(e) => setAddMenuName(e.target.value)}
                  placeholder="Contoh: Es Teh Jumbo / Pempek Lenjer"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Harga (Rp)
                  </label>
                  <RupiahPriceInput
                    value={addMenuPrice}
                    onChange={setAddMenuPrice}
                    placeholder="15.000"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kategori
                  </label>
                  <select
                    value={addMenuCategory}
                    onChange={(e) =>
                      setAddMenuCategory(e.target.value as 'makanan' | 'minuman' | 'snack')
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-semibold"
                  >
                    <option value="makanan">Makanan</option>
                    <option value="minuman">Minuman</option>
                    <option value="snack">Camilan / Snack</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Deskripsi Singkat (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={addMenuDesc}
                  onChange={(e) => setAddMenuDesc(e.target.value)}
                  placeholder="Contoh: Disajikan hangat dengan bumbu khas stan..."
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAddMenuModalOpen(false)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingNewMenu}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isSavingNewMenu ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Menu Baru</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
