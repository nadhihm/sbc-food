'use client';

import React, { useState, useMemo } from 'react';
import { MenuItem, Tenant } from '@/types';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment, classifyReviewSentiment } from '@/lib/sentiment';
import StarRating from '@/components/StarRating';
import { Star, X, MessageSquareHeart, Send, CheckCircle2, AlertCircle } from 'lucide-react';

interface MenuReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetMenu?: MenuItem | null;
  targetTenant?: Tenant | null;
}

export default function MenuReviewModal({
  isOpen,
  onClose,
  targetMenu,
  targetTenant,
}: MenuReviewModalProps) {
  const { reviews, menuItems, addMenuReview, customerName } = useCart();

  const [selectedMenuId, setSelectedMenuId] = useState<string>('');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [ratingError, setRatingError] = useState<string>('');
  const [authorName, setAuthorName] = useState<string>(customerName || '');
  const [comment, setComment] = useState<string>('');
  const [submittedNotice, setSubmittedNotice] = useState<string>('');

  const tenantMenus = useMemo(() => {
    if (!targetTenant) return [];
    return menuItems.filter((m) => m.tenantId === targetTenant.id);
  }, [targetTenant, menuItems]);

  const effectiveMenuId = targetMenu?.id || selectedMenuId || '__store__';
  const effectiveTenantId = targetMenu?.tenantId || targetTenant?.id || '';

  const targetReviews = useMemo(() => {
    if (targetMenu) {
      return reviews.filter((r) => r.menuId === targetMenu.id);
    }
    if (targetTenant) {
      return reviews.filter((r) => r.tenantId === targetTenant.id);
    }
    return [];
  }, [reviews, targetMenu, targetTenant]);

  const summary = useMemo(() => {
    return analyzeSentiment(targetReviews, targetTenant?.rating ?? 4.8);
  }, [targetReviews, targetTenant]);

  const liveSentimentPreview = useMemo(() => {
    if (rating < 1 || !comment.trim()) return null;
    return classifyReviewSentiment(rating, comment);
  }, [rating, comment]);

  if (!isOpen || (!targetMenu && !targetTenant)) return null;

  const title = targetMenu ? targetMenu.name : targetTenant?.name || 'Ulasan Stan';
  const subtitle = targetMenu ? targetTenant?.name || targetMenu.tenantName : targetTenant?.location || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError('');

    if (rating < 1) {
      setRatingError('Harap pilih rating bintang (1–5) terlebih dahulu.');
      return;
    }

    if (!effectiveMenuId || !effectiveTenantId || !comment.trim()) return;

    addMenuReview({
      menuId: effectiveMenuId,
      tenantId: effectiveTenantId,
      customerName: authorName.trim() || 'Mahasiswa',
      rating,
      comment,
    });

    setComment('');
    setRating(0);
    setHoverRating(0);
    setSubmittedNotice('Ulasan Anda berhasil disimpan dan diproses filter sentimen.');
    setTimeout(() => setSubmittedNotice(''), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 block">
              Rating &amp; Filter Sentimen Rasa
            </span>
            <h3 className="text-sm sm:text-base font-black truncate">{title}</h3>
            <p className="text-[11px] text-blue-200 truncate">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-blue-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Numeric Rating Banner */}
          <div
            className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
              summary.isNegativeMajority
                ? 'bg-slate-100 border-slate-300'
                : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`px-3 py-1.5 rounded-lg border flex items-center ${
                  summary.isNegativeMajority
                    ? 'bg-slate-200 border-slate-300'
                    : 'bg-amber-100/80 border-amber-300'
                }`}
              >
                <StarRating
                  rating={summary.averageRating}
                  size="sm"
                  muted={summary.isNegativeMajority}
                  textClassName={`text-sm font-black ${
                    summary.isNegativeMajority ? 'text-slate-700' : 'text-amber-900'
                  }`}
                />
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  {summary.totalReviews > 0
                    ? `Berdasarkan ${summary.totalReviews} penilaian pembeli`
                    : 'Belum ada ulasan pembeli'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {summary.isNegativeMajority
                    ? 'Rating rendah — urutan diturunkan ke bagian akhir'
                    : 'Sentimen positif dominan'}
                </p>
              </div>
            </div>
          </div>

          {/* Positive Summary & Positive Comments ONLY when NOT negative majority */}
          {!summary.isNegativeMajority && summary.positiveConclusion && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-800 mb-1">
                  <MessageSquareHeart className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Kesimpulan Ulasan Positif</span>
                </div>
                <p className="leading-relaxed">{summary.positiveConclusion}</p>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {summary.positiveComments.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{rev.customerName}</span>
                      <StarRating
                        rating={rev.rating}
                        size="xs"
                        textClassName="text-[11px] font-black text-amber-700"
                      />
                    </div>
                    <p className="text-slate-700 leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                    <span className="text-[10px] text-slate-400 block">{rev.createdAt}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Review Submission Form */}
          <form onSubmit={handleSubmit} className="pt-3 border-t border-slate-200 space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Tulis Penilaian Anda
            </h4>

            {submittedNotice && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            {!targetMenu && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Objek Penilaian
                </label>
                <select
                  value={effectiveMenuId}
                  onChange={(e) => setSelectedMenuId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
                >
                  <option value="__store__">Penilaian Toko / Pelayanan Stan</option>
                  {tenantMenus.map((m) => (
                    <option key={m.id} value={m.id}>
                      Menu: {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <div
                className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                  ratingError
                    ? 'bg-red-50/70 border-red-400'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-xs font-bold text-slate-700">
                  {effectiveMenuId === '__store__' ? 'Rating Toko:' : 'Rating Rasa:'}
                </span>
                <div
                  className="flex items-center gap-1"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || rating);
                    return (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onClick={() => {
                          setRating(star);
                          if (ratingError) setRatingError('');
                        }}
                        className="p-1 cursor-pointer transition hover:scale-110"
                        title={`${star} Bintang`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                  <span className="ml-1.5 text-xs font-black text-slate-700 min-w-[42px] text-right">
                    {rating > 0 ? `${rating}/5` : 'Pilih'}
                  </span>
                </div>
              </div>
              {ratingError && (
                <p className="mt-1 text-[11px] font-semibold text-red-600 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{ratingError}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Nama Anda (opsional)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20"
              />
              <textarea
                rows={2}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Ceritakan rasanya (misal: kuah gurih dan lembut, atau kurang asin)..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 resize-none"
              />
            </div>

            {liveSentimentPreview && comment.trim().length > 0 && (
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Klasifikasi Sentimen Otomatis:</span>
                <span
                  className={`font-black px-2 py-0.5 rounded ${
                    liveSentimentPreview === 'positive'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {liveSentimentPreview === 'positive' ? 'Positif' : 'Negatif'}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim Rating &amp; Ulasan</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
