'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { MenuItem, Tenant } from '@/types';
import { useCart } from '@/context/CartContext';
import { analyzeSentiment, classifyReviewSentiment } from '@/lib/sentiment';
import StarRating from '@/components/StarRating';
import {
  Star,
  X,
  MessageSquareHeart,
  Send,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Lock,
  Receipt,
} from 'lucide-react';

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
  const { reviews, menuItems, orders, addMenuReview } = useCart();

  const [selectedMenuId, setSelectedMenuId] = useState<string>('');
  const [orderCodeInput, setOrderCodeInput] = useState<string>('');
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [ratingError, setRatingError] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submittedNotice, setSubmittedNotice] = useState<string>('');

  const tenantMenus = useMemo(() => {
    if (!targetTenant) return [];
    return menuItems.filter((m) => m.tenantId === targetTenant.id);
  }, [targetTenant, menuItems]);

  const effectiveMenuId = targetMenu?.id || selectedMenuId || '__store__';
  const effectiveTenantId = targetMenu?.tenantId || targetTenant?.id || '';

  // Paid orders matching this tenant/menu that have NOT been reviewed for this exact target yet
  const eligiblePaidOrders = useMemo(() => {
    if (!effectiveTenantId) return [];
    return orders.filter((ord) => {
      if (ord.paymentStatus !== 'lunas') return false;
      const subOrder = ord.tenantOrders.find(
        (to) => to.tenantId === effectiveTenantId && to.status !== 'dibatalkan'
      );
      if (!subOrder) return false;
      if (
        effectiveMenuId !== '__store__' &&
        !subOrder.items.some((it) => it.menuId === effectiveMenuId)
      ) {
        return false;
      }
      const alreadyUsed = reviews.some(
        (r) =>
          r.verifiedOrderId?.toUpperCase() === ord.id.toUpperCase() &&
          r.menuId === effectiveMenuId &&
          r.tenantId === effectiveTenantId
      );
      return !alreadyUsed;
    });
  }, [orders, reviews, effectiveTenantId, effectiveMenuId]);

  useEffect(() => {
    if (eligiblePaidOrders.length > 0 && !orderCodeInput) {
      setOrderCodeInput(eligiblePaidOrders[0].id);
    }
  }, [eligiblePaidOrders, orderCodeInput]);

  const verificationResult = useMemo(() => {
    const cleanCode = orderCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      return {
        valid: false as const,
        reason:
          eligiblePaidOrders.length === 0
            ? 'Belum ada pesanan LUNAS yang dapat dipakai untuk ulasan ini.'
            : 'Pilih atau masukkan Kode Pesanan LUNAS Anda.',
      };
    }

    const foundOrder = orders.find((o) => o.id.toUpperCase() === cleanCode);
    if (!foundOrder) {
      return {
        valid: false as const,
        reason: 'Kode pesanan tidak ditemukan di transaksi sentra.',
      };
    }
    if (foundOrder.paymentStatus !== 'lunas') {
      return {
        valid: false as const,
        reason: 'Pesanan ini belum berstatus LUNAS.',
      };
    }
    const subOrder = foundOrder.tenantOrders.find(
      (to) => to.tenantId === effectiveTenantId && to.status !== 'dibatalkan'
    );
    if (!subOrder) {
      return {
        valid: false as const,
        reason: 'Kode pesanan ini tidak memuat pembelian di stan ini.',
      };
    }
    if (
      effectiveMenuId !== '__store__' &&
      !subOrder.items.some((it) => it.menuId === effectiveMenuId)
    ) {
      return {
        valid: false as const,
        reason: 'Kode pesanan ini tidak membeli menu yang dipilih.',
      };
    }
    const alreadyReviewed = reviews.some(
      (r) =>
        r.verifiedOrderId?.toUpperCase() === foundOrder.id.toUpperCase() &&
        r.menuId === effectiveMenuId &&
        r.tenantId === effectiveTenantId
    );
    if (alreadyReviewed) {
      return {
        valid: false as const,
        reason: 'Kode pesanan ini sudah pernah digunakan untuk ulasan menu/toko ini.',
      };
    }

    return {
      valid: true as const,
      order: foundOrder,
    };
  }, [orderCodeInput, orders, reviews, effectiveTenantId, effectiveMenuId, eligiblePaidOrders.length]);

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
  const subtitle = targetMenu
    ? targetTenant?.name || targetMenu.tenantName
    : targetTenant?.location || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRatingError('');
    setSubmitError('');

    if (!verificationResult.valid) {
      setSubmitError(verificationResult.reason);
      return;
    }

    if (rating < 1) {
      setRatingError('Harap pilih rating bintang (1–5) terlebih dahulu.');
      return;
    }

    if (!effectiveMenuId || !effectiveTenantId || !comment.trim()) return;

    const result = addMenuReview({
      menuId: effectiveMenuId,
      tenantId: effectiveTenantId,
      orderId: verificationResult.order.id,
      rating,
      comment,
    });

    if (!result.ok) {
      setSubmitError(result.message || 'Gagal mengirim ulasan.');
      return;
    }

    setComment('');
    setRating(0);
    setHoverRating(0);
    setOrderCodeInput('');
    setSubmittedNotice('Ulasan terverifikasi Anda berhasil disimpan dan diproses filter sentimen.');
    setTimeout(() => setSubmittedNotice(''), 4000);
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
              summary.totalReviews === 0
                ? 'bg-slate-50 border-slate-200'
                : summary.isNegativeMajority
                  ? 'bg-slate-100 border-slate-300'
                  : 'bg-amber-50/70 border-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {summary.totalReviews === 0 ? (
                <div className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-extrabold text-slate-600">
                  Belum Ada Rating
                </div>
              ) : (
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
              )}
              <div>
                <p className="text-xs font-extrabold text-slate-900">
                  {summary.totalReviews > 0
                    ? `Berdasarkan ${summary.totalReviews} penilaian pembeli`
                    : 'Belum ada ulasan pembeli'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {summary.totalReviews === 0
                    ? 'Jadilah pembeli pertama yang memberi ulasan resmi'
                    : summary.isNegativeMajority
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
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900 truncate">
                          {rev.customerName}
                        </span>
                        {rev.verifiedOrderId && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Terverifikasi</span>
                          </span>
                        )}
                      </div>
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

          {/* Review Submission Form (Verified Paid Buyers Only) */}
          <form onSubmit={handleSubmit} className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Tulis Penilaian Pembeli
              </h4>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                <ShieldCheck className="w-3 h-3 text-blue-700" />
                <span>Wajib Struk LUNAS</span>
              </span>
            </div>

            {submittedNotice && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            {submitError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-700 text-xs font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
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

            {/* Verified Receipt / Order Code Lookup (No Fake Name Input) */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-slate-600">
                Kode Pesanan LUNAS (Otomatis Mengambil Nama dari Struk)
              </label>

              {eligiblePaidOrders.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {eligiblePaidOrders.slice(0, 3).map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setOrderCodeInput(ord.id);
                        setSubmitError('');
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                        orderCodeInput.trim().toUpperCase() === ord.id.toUpperCase()
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100'
                      }`}
                    >
                      <Receipt className="w-3 h-3" />
                      <span>
                        {ord.id} ({ord.customerName})
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <input
                type="text"
                value={orderCodeInput}
                onChange={(e) => {
                  setOrderCodeInput(e.target.value.toUpperCase());
                  if (submitError) setSubmitError('');
                }}
                placeholder="Masukkan Kode Pesanan LUNAS, contoh: SBC-202612-1234"
                className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 uppercase"
              />

              {verificationResult.valid ? (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span className="truncate">
                      Pembeli Terverifikasi: <strong>{verificationResult.order.customerName}</strong>
                    </span>
                  </div>
                  <span className="text-[10px] font-black bg-emerald-700 text-white px-2 py-0.5 rounded shrink-0">
                    STRUK LUNAS
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <span>{verificationResult.reason}</span>
                </div>
              )}
            </div>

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

            <textarea
              rows={2}
              required
              disabled={!verificationResult.valid}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                verificationResult.valid
                  ? 'Ceritakan pengalaman/rasanya (misal: kuah gurih dan lembut, atau kurang asin)...'
                  : 'Pesan dan lunasi pesanan terlebih dahulu untuk menulis ulasan...'
              }
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 resize-none disabled:opacity-60 disabled:cursor-not-allowed"
            />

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
              disabled={!verificationResult.valid}
              className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim Rating &amp; Ulasan Terverifikasi</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
