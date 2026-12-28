'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  MessageSquare,
  Search,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { MenuItem, MenuReview, Tenant } from '@/types';
import { analyzeReviewAspects, analyzeSentiment } from '@/lib/sentiment';

interface AdminReviewModerationSectionProps {
  tenants: Tenant[];
  menuItems: MenuItem[];
  reviews: MenuReview[];
  onDeleteReview: (reviewId: string) => Promise<{ ok: boolean; error?: string }>;
  showToast: (msg: string) => void;
}

export default function AdminReviewModerationSection({
  tenants,
  menuItems,
  reviews,
  onDeleteReview,
  showToast,
}: AdminReviewModerationSectionProps) {
  const [tenantFilter, setTenantFilter] = useState<string>('all');
  const [sentimentFilter, setSentimentFilter] = useState<'all' | 'positive' | 'negative'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string>('');

  const menuNameMap = useMemo(() => {
    const map = new Map<string, string>();
    menuItems.forEach((m) => map.set(m.id, m.name));
    return map;
  }, [menuItems]);

  const tenantMap = useMemo(() => {
    const map = new Map<string, Tenant>();
    tenants.forEach((t) => map.set(t.id, t));
    return map;
  }, [tenants]);

  const tenantSummaries = useMemo(() => {
    return tenants.map((t) => {
      const tReviews = reviews.filter((r) => r.tenantId === t.id);
      const summary = analyzeSentiment(tReviews, t.rating);
      return {
        tenant: t,
        total: summary.totalReviews,
        avgRating: summary.averageRating,
        positiveCount: summary.positiveCount,
        negativeCount: summary.negativeCount,
      };
    });
  }, [tenants, reviews]);

  const aspectAnalysis = useMemo(() => {
    const scopeReviews =
      tenantFilter === 'all'
        ? reviews
        : reviews.filter((r) => r.tenantId === tenantFilter);
    return analyzeReviewAspects(scopeReviews);
  }, [reviews, tenantFilter]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      const matchTenant = tenantFilter === 'all' || r.tenantId === tenantFilter;
      const matchSentiment = sentimentFilter === 'all' || r.sentiment === sentimentFilter;
      if (!matchTenant || !matchSentiment) return false;
      if (!q) return true;
      const tenantName = tenantMap.get(r.tenantId)?.name.toLowerCase() || '';
      const menuName =
        r.menuId === '__store__'
          ? 'ulasan toko pelayanan stan'
          : (menuNameMap.get(r.menuId) || '').toLowerCase();
      return (
        r.customerName.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.verifiedOrderId || '').toLowerCase().includes(q) ||
        tenantName.includes(q) ||
        menuName.includes(q)
      );
    });
  }, [reviews, tenantFilter, sentimentFilter, searchQuery, tenantMap, menuNameMap]);

  const handleConfirmDelete = async (review: MenuReview) => {
    setActionError('');
    setDeletingId(review.id);
    try {
      const res = await onDeleteReview(review.id);
      if (!res.ok) {
        setActionError(res.error || 'Gagal menghapus ulasan.');
        return;
      }
      setConfirmDeleteId(null);
      showToast(`Ulasan dari "${review.customerName}" berhasil dihapus.`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-start gap-2">
          <MessageSquare className="w-4 h-4 text-blue-900 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              Pantau &amp; Moderasi Ulasan Pembeli
            </h3>
            <p className="text-xs text-slate-500">
              Lihat ringkasan rating setiap stan serta hapus komentar yang tidak pantas atau spam.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-blue-950 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md self-start sm:self-auto">
          Total: {reviews.length} Ulasan
        </span>
      </div>

      {/* Ringkasan Rating Per Stan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {tenantSummaries.map(({ tenant, total, avgRating, positiveCount, negativeCount }) => {
          const isSelected = tenantFilter === tenant.id;
          return (
            <button
              key={tenant.id}
              type="button"
              onClick={() => setTenantFilter(isSelected ? 'all' : tenant.id)}
              className={`text-left p-3.5 rounded-lg border transition cursor-pointer ${
                isSelected
                  ? 'bg-blue-50 border-blue-700 ring-1 ring-blue-700'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg shrink-0">{tenant.avatar}</span>
                  <span className="font-extrabold text-slate-900 text-xs truncate">
                    {tenant.name}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[11px] shrink-0">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {avgRating.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span>{total} ulasan</span>
                <span className="flex items-center gap-2 font-bold">
                  <span className="text-emerald-700">+{positiveCount}</span>
                  <span className="text-rose-600">-{negativeCount}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Ringkasan Analisis Aspek NLP (Beta) */}
      <div className="bg-slate-50 rounded-lg p-3.5 sm:p-4 border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Sparkles className="w-4 h-4 text-blue-800 shrink-0" />
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Analisis Sentimen Aspek Ulasan
            </h4>
            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-200 text-[10px] font-black">
              BETA NLP
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-semibold">
            {aspectAnalysis.totalAnalyzed} ulasan dianalisis ({tenantFilter === 'all' ? 'Semua Stan' : tenantMap.get(tenantFilter)?.name || 'Stan'})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {aspectAnalysis.aspects.map((asp) => (
            <div
              key={asp.key}
              className="bg-white rounded-lg p-2.5 border border-slate-200 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-800">{asp.label}</span>
                <span className="font-black text-blue-900">
                  {asp.totalMentions > 0 ? `${asp.positiveRate}% Positif` : 'Belum ada data'}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${asp.totalMentions > 0 ? asp.positiveRate : 0}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold">
                <span className="text-emerald-700">+{asp.positive} positif</span>
                <span className="text-rose-600">-{asp.negative} negatif</span>
              </div>
            </div>
          ))}
        </div>

        {aspectAnalysis.topKeywords.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-200/80">
            <span className="text-[11px] font-bold text-slate-600 mr-1">
              Kata Kunci Dominan:
            </span>
            {aspectAnalysis.topKeywords.map((kw) => (
              <span
                key={kw.word}
                className="px-2 py-0.5 rounded bg-white border border-slate-300 text-[11px] font-bold text-slate-700"
              >
                {kw.word} ({kw.count})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pembeli, komentar, menu, atau kode struk..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={tenantFilter}
            onChange={(e) => setTenantFilter(e.target.value)}
            className="px-2.5 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="all">Semua Stan</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'positive', label: 'Positif' },
                { id: 'negative', label: 'Negatif' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSentimentFilter(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  sentimentFilter === opt.id
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Daftar Ulasan */}
      {filteredReviews.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          Belum ada ulasan pembeli yang cocok dengan filter saat ini.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredReviews.map((rev) => {
            const tenant = tenantMap.get(rev.tenantId);
            const isStoreReview = rev.menuId === '__store__';
            const targetLabel = isStoreReview
              ? 'Ulasan Toko / Pelayanan'
              : menuNameMap.get(rev.menuId) || 'Menu Stan';
            const isConfirming = confirmDeleteId === rev.id;
            const isDeleting = deletingId === rev.id;

            return (
              <div
                key={rev.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-slate-900 text-xs">
                      {rev.customerName}
                    </span>

                    <div className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3 h-3 ${
                            star <= rev.rating
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold border ${
                        rev.sentiment === 'positive'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {rev.sentiment === 'positive' ? (
                        <ThumbsUp className="w-2.5 h-2.5" />
                      ) : (
                        <ThumbsDown className="w-2.5 h-2.5" />
                      )}
                      {rev.sentiment === 'positive' ? 'Positif' : 'Negatif'}
                    </span>

                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">
                      {tenant?.avatar} {tenant?.name || rev.tenantId}
                    </span>

                    <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-900">
                      {targetLabel}
                    </span>
                  </div>

                  <p className="text-xs text-slate-800 leading-relaxed bg-white p-2.5 rounded-md border border-slate-200">
                    &ldquo;{rev.comment}&rdquo;
                  </p>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500">
                    {rev.verifiedOrderId && (
                      <span className="font-mono font-semibold text-slate-600">
                        Struk: {rev.verifiedOrderId}
                      </span>
                    )}
                    <span>{rev.createdAt}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleConfirmDelete(rev)}
                        className="px-2.5 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-bold text-[11px] cursor-pointer disabled:opacity-60"
                      >
                        {isDeleting ? 'Menghapus...' : 'Yakin Hapus'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 text-slate-700 font-bold text-[11px] cursor-pointer"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActionError('');
                        setConfirmDeleteId(rev.id);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
