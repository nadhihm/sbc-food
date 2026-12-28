'use client';

import React, { useState } from 'react';
import { Bot, X, Sparkles, Send, Plus, Check, GraduationCap } from 'lucide-react';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { AnimatePresence } from 'framer-motion';
import { searchMenusWithNLP } from '@/lib/nlpEngine';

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
  const { addToCart, isMenuAvailable, menuItems, reviews, totalItems } = useCart();
  const [addedIds, setAddedIds] = useState<string[]>([]);

  const initialMessages: ChatMessage[] = [
    {
      id: '1',
      sender: 'bot',
      text: 'Halo! Saya Asisten Menu SBC Food (Beta NLP). Coba ketik kalimat bebas, misal: "ayam tidak pedas dibawah 15rb" atau "minuman segar murah".',
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  const quickPrompts = [
    { label: '🚫🌶️ Gak Pedas < 15k', query: 'makanan tidak pedas dibawah 15rb' },
    { label: '🔥 Menu Pedas', query: 'pedas' },
    { label: '🥟 Pempek Palembang', query: 'pempek palembang' },
    { label: '🥤 Minuman Segar', query: 'minuman segar' },
    { label: '💰 Budget 12rb', query: 'budget 12rb terlaris' },
  ];

  const handleSend = (userText: string) => {
    if (!userText.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    setTimeout(() => {
      const availableMenus = menuItems.filter((m) => isMenuAvailable(m.id, m.tenantId));
      const nlpResult = searchMenusWithNLP(userText, availableMenus, reviews);
      const meta: Record<string, { matchPercent: number; reasons: string[] }> = {};
      nlpResult.recommendations.forEach((rec) => {
        meta[rec.item.id] = {
          matchPercent: rec.matchPercent,
          reasons: rec.reasons,
        };
      });

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: nlpResult.botReply,
        detectedTags: nlpResult.intent.detectedTags,
        recommendations: nlpResult.recommendations.map((r) => r.item),
        nlpMeta: meta,
      };

      setMessages((prev) => [...prev, botMsg]);
    }, 250);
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
                        BETA NLP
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
                    onClick={() => handleSend(p.query)}
                    className="text-xs font-bold bg-white border border-slate-300 hover:border-blue-900 text-slate-800 hover:text-blue-900 px-3 py-1 rounded-md whitespace-nowrap transition cursor-pointer shrink-0 shadow-2xs"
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
              </div>

              {/* Chat Input */}
              <div className="p-3 border-t border-slate-300 bg-white flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  placeholder="Ketik menu... (contoh: yang pedas)"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSend(input);
                  }}
                  className="flex-1 bg-slate-100 border border-slate-300 rounded-md px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
                <button
                  type="button"
                  onClick={() => handleSend(input)}
                  className="p-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-md shadow-xs transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
