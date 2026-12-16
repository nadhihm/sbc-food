'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Order } from '@/types';
import { useCart } from '@/context/CartContext';
import { classifyReviewSentiment } from '@/lib/sentiment';
import StarRating from '@/components/StarRating';
import {
  AlertCircle,
  CheckCircle2,
  Send,
  ShieldCheck,
  Star,
  Store,
  Utensils,
  X,
} from 'lucide-react';

interface PostOrderReviewModalProps {
  order: Order | null;
  onClose: () => void;
}

interface ReviewTargetItem {
  key: string;
  tenantId: string;
  menuId: string;
  title: string;
  subtitle: string;
  kind: 'menu' | 'store';
}

export default function PostOrderReviewModal({
  order,
  onClose,
}: PostOrderReviewModalProps) {
  const { reviews, addMenuReview } = useCart();

  const [selectedKey, setSelectedKey] = useState<string>('');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [ratingError, setRatingError] = useState<string>('');
  const [commentError, setCommentError] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [submittedNotice, setSubmittedNotice] = useState<string>('');

  const targets = useMemo<ReviewTargetItem[]>(() => {
    if (!order) return [];
    const list: ReviewTargetItem[] = [];
    const seen = new Set<string>();

    order.tenantOrders.forEach((sub) => {
      if (sub.status === 'dibatalkan') return;

      sub.items.forEach((it) => {
        const key = `${sub.tenantId}::${it.menuId}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            key,
            tenantId: sub.tenantId,
            menuId: it.menuId,
            title: it.menuName,
            subtitle: `Menu • ${sub.tenantName}`,
            kind: 'menu',
          });
        }
      });

      const storeKey = `${sub.tenantId}::__store__`;
      if (!seen.has(storeKey)) {
        seen.add(storeKey);
        list.push({
          key: storeKey,
          tenantId: sub.tenantId,
          menuId: '__store__',
          title: `Kedai ${sub.tenantName}`,
          subtitle: 'Pelayanan, Kebersihan & Kecepatan Kedai',
          kind: 'store',
        });
      }
    });

    return list;
  }, [order]);

  const reviewByKey = useMemo(() => {
    const map = new Map<string, (typeof reviews)[number]>();
    if (!order) return map;
    reviews.forEach((r) => {
      if (r.verifiedOrderId?.toUpperCase() === order.id.toUpperCase()) {
        map.set(`${r.tenantId}::${r.menuId}`, r);
      }
    });
    return map;
  }, [reviews, order]);

  useEffect(() => {
    if (!order) return;
    const firstPending = targets.find((t) => !reviewByKey.has(t.key));
    setSelectedKey(firstPending?.key || targets[0]?.key || '');
    setRating(0);
    setHoverRating(0);
    setComment('');
    setRatingError('');
    setCommentError('');
    setSubmitError('');
  }, [order, targets, reviewByKey]);

  const activeTarget = useMemo(
    () => targets.find((t) => t.key === selectedKey) || targets[0] || null,
    [targets, selectedKey]
  );

  const reviewedCount = targets.filter((t) => reviewByKey.has(t.key)).length;
  const allReviewed = targets.length > 0 && reviewedCount === targets.length;

  const liveSentiment = useMemo(() => {
    if (rating < 1 || !comment.trim()) return null;
    return classifyReviewSentiment(rating, comment);
  }, [rating, comment]);

  if (!order) return null;

  const isActiveAlreadyReviewed = activeTarget ? reviewByKey.has(activeTarget.key) : false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError('');
    setCommentError('');
    setSubmitError('');

    if (!activeTarget) return;

    let hasErr = false;
    if (rating < 1) {
      setRatingError('Pilih rating bintang (1–5) terlebih dahulu.');
      hasErr = true;
    }
    if (!comment.trim()) {
      setCommentError('Tulis komentar singkat terlebih dahulu.');
      hasErr = true;
    }
    if (hasErr) return;

    const res = addMenuReview({
      menuId: activeTarget.menuId,
      tenantId: activeTarget.tenantId,
      orderId: order.id,
      rating,
      comment: comment.trim(),
    });

    if (!res.ok) {
      setSubmitError(res.message || 'Gagal mengirim ulasan.');
      return;
    }

    setRating(0);
    setHoverRating(0);
    setComment('');
    setSubmittedNotice(`Ulasan untuk "${activeTarget.title}" berhasil dikirim!`);
    setTimeout(() => setSubmittedNotice(''), 3500);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Ulasan Pembeli Terverifikasi
              </span>
              <span className="text-[10px] font-mono font-bold bg-blue-900 border border-blue-700 px-2 py-0.5 rounded text-blue-100">
                {order.id}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-black truncate mt-0.5">
              Beri Rating Menu &amp; Kedai
            </h3>
            <p className="text-[11px] text-blue-200 truncate">
              Pembeli: {order.customerName} • {reviewedCount}/{targets.length} sudah diulas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-blue-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {submittedNotice && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{submittedNotice}</span>
            </div>
          )}

          {/* Daftar Item Menu & Kedai dalam Struk Ini */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Pilih Menu atau Kedai yang Ingin Diulas:
            </span>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {targets.map((item) => {
                const existing = reviewByKey.get(item.key);
                const isSelected = activeTarget?.key === item.key;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setSelectedKey(item.key);
                      setRating(0);
                      setHoverRating(0);
                      setComment('');
                      setRatingError('');
                      setCommentError('');
                      setSubmitError('');
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between gap-2.5 ${
                      isSelected
                        ? 'bg-blue-50 border-blue-800 ring-1 ring-blue-800'
                        : existing
                          ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-50'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
                          item.kind === 'store'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        {item.kind === 'store' ? (
                          <Store className="w-4 h-4" />
                        ) : (
                          <Utensils className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-extrabold text-slate-900 block truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] text-slate-500 block truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>

                    {existing ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 border border-emerald-300 text-[10px] font-black text-emerald-900 shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        ★ {existing.rating}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-300 text-slate-700 shrink-0">
                        {isSelected ? 'Sedang Diisi' : 'Pilih'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {allReviewed && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                Semua menu dan kedai di pesanan ini sudah Anda ulas. Terima kasih atas masukan Anda!
              </span>
            </div>
          )}

          {activeTarget && (
            isActiveAlreadyReviewed ? (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    Ulasan Anda untuk {activeTarget.title}
                  </span>
                  <StarRating
                    rating={reviewByKey.get(activeTarget.key)!.rating}
                    size="xs"
                    textClassName="text-xs font-black text-amber-800"
                  />
                </div>
                <p className="text-slate-700 bg-white p-2.5 rounded border border-slate-200">
                  &ldquo;{reviewByKey.get(activeTarget.key)!.comment}&rdquo;
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 truncate">
                    Nilai: {activeTarget.title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded shrink-0">
                    <ShieldCheck className="w-3 h-3" />
                    Struk Lunas
                  </span>
                </div>

                {submitError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div>
                  <div
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border ${
                      ratingError
                        ? 'bg-rose-50/70 border-rose-400'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <span className="text-xs font-bold text-slate-700">
                      {activeTarget.kind === 'store' ? 'Rating Kedai:' : 'Rating Rasa Menu:'}{' '}
                      <span className="text-rose-600">*</span>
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
                                active ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-1.5 text-xs font-black text-slate-700 min-w-[38px] text-right">
                        {rating > 0 ? `${rating}/5` : 'Pilih'}
                      </span>
                    </div>
                  </div>
                  {ratingError && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">{ratingError}</p>
                  )}
                </div>

                <div>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => {
                      setComment(e.target.value);
                      if (commentError) setCommentError('');
                    }}
                    placeholder={
                      activeTarget.kind === 'store'
                        ? 'Ceritakan pelayanan, kebersihan, atau kecepatan kedai...'
                        : 'Ceritakan rasa, porsi, atau kesegaran menu ini...'
                    }
                    className={`w-full px-3 py-2 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 resize-none ${
                      commentError
                        ? 'border-rose-500 bg-rose-50/40'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  />
                  {commentError && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">{commentError}</p>
                  )}
                </div>

                {liveSentiment && comment.trim().length > 0 && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Filter Sentimen Otomatis:</span>
                    <span
                      className={`font-black px-2 py-0.5 rounded ${
                        liveSentiment === 'positive'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {liveSentiment === 'positive' ? 'Positif' : 'Negatif'}
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim Ulasan</span>
                </button>
              </form>
            )
          )}
        </div>
      </div>
    </div>
  );
}
