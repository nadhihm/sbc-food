'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bot, X, Sparkles, Send, Plus, Check, Loader2, ShieldAlert, Clock } from 'lucide-react';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { AnimatePresence } from 'framer-motion';
import { detectProfanity, searchMenusWithNLP } from '@/lib/nlpEngine';

const CHAT_BAN_STORAGE_KEY = 'sbc_chat_moderation_ban_v2';

function formatBanCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  detectedTags?: string[];
  recommendations?: MenuItem[];
  nlpMeta?: Record<string, { matchPercent: number; reasons: string[] }>;
}

export default function VirtualConcierge() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [engineMode, setEngineMode] = useState<'beta' | 'gemini' | 'n8n'>('beta');
  const [bannedUntil, setBannedUntil] = useState<number>(0);
  const [violationCount, setViolationCount] = useState<number>(0);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const {
    addToCart,
    isMenuAvailable,
    menuItems,
    reviews,
    tenants,
    isTenantOpen,
    getTenantOperatingHours,
    totalItems,
  } = useCart();
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastSentAtRef = useRef<number>(0);

  useEffect(() => {
    try {
      // Bersihkan key lama agar sesi uji coba sebelumnya langsung terbuka
      localStorage.removeItem('sbc_chat_moderation_ban_v1');

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        if (params.get('reset_chat') === 'sbc_admin') {
          localStorage.removeItem(CHAT_BAN_STORAGE_KEY);
          setBannedUntil(0);
          setViolationCount(0);
          params.delete('reset_chat');
          const cleanSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
          return;
        }
      }

      const saved = localStorage.getItem(CHAT_BAN_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const until = Number(parsed?.bannedUntil || 0);
        const count = Number(parsed?.violationCount || 0);
        setViolationCount(count);
        if (until > Date.now()) {
          setBannedUntil(until);
        }
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const remainingBanMs = Math.max(0, bannedUntil - nowMs);
  const isBanned = remainingBanMs > 0;

  useEffect(() => {
    if (bannedUntil <= Date.now()) return;
    setNowMs(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= bannedUntil) {
        setBannedUntil(0);
        try {
          localStorage.setItem(
            CHAT_BAN_STORAGE_KEY,
            JSON.stringify({ bannedUntil: 0, violationCount })
          );
        } catch {
          // Ignore storage error
        }
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [bannedUntil, violationCount]);

  const applyChatBan = (baseHours = 2) => {
    const nextCount = violationCount + 1;
    const hours = nextCount >= 2 ? Math.max(baseHours, 6) : baseHours;
    const until = Date.now() + hours * 60 * 60 * 1000;
    setViolationCount(nextCount);
    setBannedUntil(until);
    setNowMs(Date.now());
    try {
      localStorage.setItem(
        CHAT_BAN_STORAGE_KEY,
        JSON.stringify({ bannedUntil: until, violationCount: nextCount })
      );
    } catch {
      // Ignore storage error
    }
    return hours;
  };

  const initialMessages: ChatMessage[] = [
    {
      id: '1',
      sender: 'bot',
      text: 'Hai! Saya Asisten Menu SBC Food (Beta NLP). Kamu bisa sapa dulu atau langsung tanya menu, misal: "ayam tidak pedas dibawah 15rb" atau "lagi haus pengen yg seger".',
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, isOpen]);

  const quickPrompts = [
    { label: '👋 Hai!', query: 'hai' },
    { label: '🚫🌶️ Gak Pedas < 15k', query: 'makanan tidak pedas dibawah 15rb' },
    { label: '🔥 Menu Pedas', query: 'pedas' },
    { label: '🥟 Pempek Palembang', query: 'pempek palembang' },
    { label: '🥤 Minuman Segar', query: 'minuman segar' },
    { label: '💰 Budget 12rb', query: 'budget 12rb terlaris' },
  ];

  const handleSend = async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed || isLoading || isBanned) return;

    // Anti-spam klik cepat (minimal jeda 1,2 detik antar pesan)
    const now = Date.now();
    if (now - lastSentAtRef.current < 1200) return;
    lastSentAtRef.current = now;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg].slice(-5).map((m) => ({
      sender: m.sender,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    // Moderasi kata kasar / vulgar lokal (langsung blokir 2 jam, hemat API)
    const localModeration = detectProfanity(trimmed);
    if (localModeration.isAbusive) {
      const banHours = applyChatBan(2);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'bot',
          text: `Pesan Anda terdeteksi mengandung bahasa kasar atau tidak pantas. Sesuai aturan SBC Food, akses Asisten Menu diblokir sementara selama ${banHours} jam.`,
          detectedTags: ['Moderasi NLP', `Diblokir ${banHours} Jam`],
        },
      ]);
      return;
    }

    setIsLoading(true);

    const availableMenus = menuItems.filter((m) => isMenuAvailable(m.id, m.tenantId));

    try {
      const res = await fetch('/api/nlp-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(0, -1),
          tenants: tenants.map((t) => {
            const hrs = getTenantOperatingHours(t.id);
            return {
              id: t.id,
              name: t.name,
              location: t.location,
              isOpen: isTenantOpen(t.id),
              hours: `${hrs.openTime}–${hrs.closeTime}`,
            };
          }),
          availableMenus: availableMenus.map((m) => ({
            id: m.id,
            name: m.name,
            tenantName: m.tenantName,
            price: m.price,
            category: m.category,
            description: m.description,
            spicyLevel: m.spicyLevel || 0,
            isPopular: Boolean(m.isPopular),
          })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.isAbusive) {
          const banHours = applyChatBan(Number(data.banHours) || 2);
          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              sender: 'bot',
              text:
                data.reply ||
                `Mohon gunakan bahasa yang sopan. Fitur chat diblokir sementara selama ${banHours} jam.`,
              detectedTags: Array.isArray(data.detectedTags)
                ? data.detectedTags
                : ['Moderasi AI', `Diblokir ${banHours} Jam`],
            },
          ]);
          setIsLoading(false);
          return;
        }
        if (data?.mode === 'gemini' || data?.mode === 'n8n') {
          setEngineMode(data.mode);
          const menuById = new Map(availableMenus.map((m) => [m.id, m]));
          const matchedItems: MenuItem[] = [];
          const meta: Record<string, { matchPercent: number; reasons: string[] }> = {};

          if (Array.isArray(data.recommendations)) {
            data.recommendations.forEach((rec: { menuId: string; matchPercent?: number; reason?: string }) => {
              const found = menuById.get(rec.menuId);
              if (found) {
                matchedItems.push(found);
                meta[found.id] = {
                  matchPercent: rec.matchPercent || 92,
                  reasons: rec.reason ? [rec.reason] : [],
                };
              }
            });
          }

          setMessages((prev) => [
            ...prev,
            {
              id: (Date.now() + 1).toString(),
              sender: 'bot',
              text: data.reply,
              detectedTags: Array.isArray(data.detectedTags) ? data.detectedTags : [],
              recommendations: matchedItems,
              nlpMeta: meta,
            },
          ]);
          setIsLoading(false);
          return;
        }
      }
    } catch {
      // Fall back cleanly to local Beta NLP engine below
    }

    const nlpResult = searchMenusWithNLP(trimmed, availableMenus, reviews);
    const meta: Record<string, { matchPercent: number; reasons: string[] }> = {};
    nlpResult.recommendations.forEach((rec) => {
      meta[rec.item.id] = {
        matchPercent: rec.matchPercent,
        reasons: rec.reasons,
      };
    });

    setMessages((prev) => [
      ...prev,
      {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: nlpResult.botReply,
        detectedTags: nlpResult.intent.detectedTags,
        recommendations: nlpResult.recommendations.map((r) => r.item),
        nlpMeta: meta,
      },
    ]);
    setIsLoading(false);
  };

  const handleAddFromBot = (item: MenuItem) => {
    addToCart(item);
    setAddedIds((prev) => [...prev, item.id]);
    setTimeout(() => {
      setAddedIds((prev) => prev.filter((id) => id !== item.id));
    }, 2000);
  };

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <>
      {/* Floating Widget Button - Clean Boxy Modern */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`fixed right-3 sm:right-6 z-40 flex items-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 bg-blue-900 hover:bg-blue-800 text-white rounded-lg shadow-lg cursor-pointer border border-blue-700 transition-all ${
          totalItems > 0 ? 'bottom-24 sm:bottom-24' : 'bottom-4 sm:bottom-6'
        }`}
      >
        <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-blue-200" />
        <span className="text-xs sm:text-sm font-bold">Tanya Menu SBC</span>
        <span className="w-2 h-2 rounded-full bg-emerald-400" />
      </button>

      {/* Chat Window Modal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 sm:inset-auto sm:bottom-20 sm:right-6 z-50 sm:w-[420px] max-h-[92dvh] sm:max-h-[85dvh] flex flex-col p-3 sm:p-0">
            {/* Mobile Backdrop */}
            <div
              className="sm:hidden fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setIsOpen(false)}
            />

            <div className="relative bg-white rounded-lg shadow-2xl border-2 border-slate-300 flex flex-col h-full max-h-[90dvh] sm:max-h-[85dvh] overflow-hidden z-10">
              {/* Header with High Contrast Close Button */}
              <div className="p-3.5 bg-blue-950 text-white flex items-center justify-between border-b border-blue-800 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-md bg-blue-900 flex items-center justify-center text-white border border-blue-700">
                    <Bot className="w-4 h-4 text-blue-200" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold flex items-center gap-1.5 flex-wrap">
                      <span>Asisten Menu SBC</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[10px] font-black tracking-wide">
                        {engineMode === 'gemini'
                          ? 'BETA NLP • GEMINI AI'
                          : engineMode === 'n8n'
                          ? 'BETA NLP • N8N'
                          : 'BETA NLP'}
                      </span>
                    </h4>
                    <p className="text-[11px] text-blue-200">
                      Pencarian Bahasa Alami &amp; Negasi
                    </p>
                  </div>
                </div>

                {/* Explicit Close Button with High Visibility */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-900 hover:bg-rose-700 text-white border border-blue-700 text-xs font-bold transition cursor-pointer"
                  title="Tutup Chat"
                >
                  <X className="w-4 h-4" />
                  <span>Tutup</span>
                </button>
              </div>

              {/* Quick Prompts */}
              <div className="p-2.5 bg-slate-100 border-b border-slate-200 flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0">
                {quickPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isBanned || isLoading}
                    onClick={() => handleSend(p.query)}
                    className="text-xs font-bold bg-white border border-slate-300 hover:border-blue-900 text-slate-800 hover:text-blue-900 px-3 py-1 rounded-md whitespace-nowrap transition cursor-pointer shrink-0 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Messages Body */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50 min-h-0">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs sm:text-sm ${
                        msg.sender === 'user'
                          ? 'bg-blue-900 text-white shadow-xs'
                          : 'bg-white border border-slate-300 text-slate-900 shadow-xs'
                      }`}
                    >
                      <p className="leading-relaxed">{msg.text}</p>
                      {msg.sender === 'bot' && msg.detectedTags && msg.detectedTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-slate-100">
                          {msg.detectedTags.map((tag, tIdx) => (
                            <span
                              key={tIdx}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200 text-[10px] font-bold"
                            >
                              <Sparkles className="w-2.5 h-2.5 text-blue-700" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.recommendations && msg.recommendations.length > 0 && (
                      <div className="mt-2.5 space-y-2 w-full max-w-[92%]">
                        {msg.recommendations.map((item) => {
                          const meta = msg.nlpMeta?.[item.id];
                          return (
                            <div
                              key={item.id}
                              className="bg-white border border-slate-300 rounded-lg p-3 flex items-center justify-between gap-2.5 shadow-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] text-blue-900 font-bold">
                                    {item.tenantName}
                                  </span>
                                  {meta && (
                                    <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                      {meta.matchPercent}% cocok
                                    </span>
                                  )}
                                </div>
                                <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                  {item.name}
                                </h5>
                                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                  <span className="text-xs font-bold text-slate-700">
                                    {formatRupiah(item.price)}
                                  </span>
                                  {meta && meta.reasons.length > 0 && (
                                    <span className="text-[10px] text-slate-500 font-medium">
                                      • {meta.reasons[0]}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleAddFromBot(item)}
                                className={`p-2 rounded-md text-xs font-bold flex items-center gap-1 transition cursor-pointer border shrink-0 ${
                                  addedIds.includes(item.id)
                                    ? 'bg-emerald-700 text-white border-emerald-700'
                                    : 'bg-blue-50 hover:bg-blue-900 text-blue-900 hover:text-white border-blue-300'
                                }`}
                              >
                                {addedIds.includes(item.id) ? (
                                  <Check className="w-4 h-4" />
                                ) : (
                                  <>
                                    <Plus className="w-4 h-4" />
                                    <span className="hidden sm:inline">Pesan</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}

                {isLoading && (
                  <div className="flex items-start">
                    <div className="bg-white border border-slate-300 text-slate-600 rounded-lg px-3.5 py-2.5 text-xs flex items-center gap-2 shadow-xs">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-900" />
                      <span>Sedang memproses pertanyaan...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input / Ban Lock Notice */}
              {isBanned ? (
                <div className="p-3.5 border-t border-rose-200 bg-rose-50 text-rose-950 shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-rose-800">
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Chat Diblokir Sementara</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-700 text-white font-mono text-xs font-black">
                      <Clock className="w-3 h-3" />
                      {formatBanCountdown(remainingBanMs)}
                    </span>
                  </div>
                  <p className="text-[11px] text-rose-800 leading-snug">
                    Terdeteksi kata kasar/tidak pantas. Silakan tunggu hingga hitung mundur selesai untuk menggunakan Asisten Menu lagi.
                  </p>
                </div>
              ) : (
                <div className="p-3 border-t border-slate-300 bg-white flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    placeholder="Sapa atau tanya menu... (contoh: hai / gak pedas < 15rb)"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSend(input);
                    }}
                    disabled={isLoading}
                    className="flex-1 bg-slate-100 border border-slate-300 rounded-md px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => handleSend(input)}
                    disabled={isLoading}
                    className="p-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-md shadow-xs transition cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
