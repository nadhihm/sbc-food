'use client';

import React, { useState } from 'react';
import { Bot, X, Sparkles, Send, Plus, Check, GraduationCap } from 'lucide-react';
import { MENU_ITEMS } from '@/data/mockData';
import { MenuItem } from '@/types';
import { useCart } from '@/context/CartContext';
import { motion, AnimatePresence } from 'framer-motion';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  recommendations?: MenuItem[];
}

export default function VirtualConcierge() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const { addToCart } = useCart();
  const [addedIds, setAddedIds] = useState<string[]>([]);

  const initialMessages: ChatMessage[] = [
    {
      id: '1',
      sender: 'bot',
      text: 'Halo! Saya Asisten Virtual SBC Food UIN Raden Fatah. Mau cari makanan pedas, menu hemat mahasiswa, atau minuman segar? Tanya saya di sini ya!',
    },
  ];

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);

  const quickPrompts = [
    { label: '🔥 Menu Pedas', query: 'pedas' },
    { label: '🥟 Pempek Palembang', query: 'pempek' },
    { label: '🥤 Minuman Segar', query: 'minuman' },
    { label: '💰 Budget Mahasiswa < 15k', query: 'hemat' },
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
      const q = userText.toLowerCase();
      let matched: MenuItem[] = [];
      let botReply = '';

      if (q.includes('pedas') || q.includes('geprek') || q.includes('sambal')) {
        matched = MENU_ITEMS.filter((m) => (m.spicyLevel && m.spicyLevel > 0) || m.name.toLowerCase().includes('geprek'));
        botReply = 'Rekomendasi menu pedas mantap di SBC Food yang paling favorit:';
      } else if (q.includes('pempek') || q.includes('cuko') || q.includes('palembang') || q.includes('kapal')) {
        matched = MENU_ITEMS.filter((m) => m.tenantId === 't-pempek');
        botReply = 'Cita rasa khas Palembang dari Stan Pempek Cek Ayu:';
      } else if (q.includes('minum') || q.includes('haus') || q.includes('jus') || q.includes('segar') || q.includes('kopi')) {
        matched = MENU_ITEMS.filter((m) => m.category === 'minuman');
        botReply = 'Pelepas dahaga segar dari Stan Jus Buah & Kopi SBC:';
      } else if (q.includes('hemat') || q.includes('murah') || q.includes('15') || q.includes('budget')) {
        matched = MENU_ITEMS.filter((m) => m.price <= 14000);
        botReply = 'Menu ramah kantong mahasiswa di bawah Rp 15.000:';
      } else {
        matched = MENU_ITEMS.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.tenantName.toLowerCase().includes(q)
        );
        if (matched.length > 0) {
          botReply = `Berikut menu yang cocok dengan "${userText}":`;
        } else {
          matched = MENU_ITEMS.filter((m) => m.isPopular);
          botReply = `Belum menemukan menu persis "${userText}". Tapi ini menu terlaris hari ini di SBC Food:`;
        }
      }

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: botReply,
        recommendations: matched.slice(0, 3),
      };

      setMessages((prev) => [...prev, botMsg]);
    }, 350);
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
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-900 via-indigo-900 to-orange-600 text-white rounded-full shadow-xl shadow-blue-950/30 cursor-pointer border border-white/20"
      >
        <Bot className="w-5 h-5 text-amber-300" />
        <span className="text-xs font-bold hidden sm:inline">Tanya Menu SBC</span>
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 sm:inset-auto sm:bottom-20 sm:right-5 z-50 sm:w-96 flex flex-col">
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="bg-white sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col h-full sm:h-[520px] overflow-hidden"
            >
              <div className="p-4 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white flex items-center justify-between border-b border-blue-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold flex items-center gap-1.5">
                      <span>Asisten Virtual SBC</span>
                      <Sparkles className="w-3 h-3 text-amber-400" />
                    </h4>
                    <p className="text-[10px] text-blue-200 flex items-center gap-1">
                      <GraduationCap className="w-3 h-3 text-blue-300" />
                      <span>UIN Raden Fatah Palembang</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/60 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-2.5 bg-blue-50/50 border-b border-blue-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {quickPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSend(p.query)}
                    className="text-[10px] font-bold bg-white border border-blue-200 hover:border-blue-600 text-blue-900 hover:text-blue-700 px-3 py-1 rounded-full whitespace-nowrap transition cursor-pointer shrink-0 shadow-2xs"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50">
                {messages.map((msg) => (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                        msg.sender === 'user'
                          ? 'bg-blue-900 text-white rounded-br-xs shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'
                      }`}
                    >
                      <p className="leading-relaxed">{msg.text}</p>
                    </div>

                    {msg.recommendations && msg.recommendations.length > 0 && (
                      <div className="mt-2 space-y-2 w-full max-w-[90%]">
                        {msg.recommendations.map((item) => (
                          <div
                            key={item.id}
                            className="bg-white border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between gap-2 shadow-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <span className="text-[10px] text-blue-700 font-bold block">
                                {item.tenantName}
                              </span>
                              <h5 className="text-xs font-bold text-slate-900 truncate">
                                {item.name}
                              </h5>
                              <span className="text-[11px] font-bold text-orange-600">
                                {formatRupiah(item.price)}
                              </span>
                            </div>

                            <motion.button
                              whileTap={{ scale: 0.9 }}
                              type="button"
                              onClick={() => handleAddFromBot(item)}
                              className={`p-2 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                                addedIds.includes(item.id)
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-orange-50 hover:bg-orange-100 text-orange-700'
                              }`}
                            >
                              {addedIds.includes(item.id) ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                            </motion.button>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              <div className="p-3 border-t border-slate-200 bg-white flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Ketik menu... (contoh: yang pedas)"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSend(input);
                  }}
                  className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => handleSend(input)}
                  className="p-2.5 bg-blue-900 hover:bg-blue-800 text-white rounded-xl shadow-xs transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
