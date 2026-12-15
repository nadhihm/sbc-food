'use client';

import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Flame, Store, TrendingUp } from 'lucide-react';
import { Order, Tenant } from '@/types';

export type ExtendedPeriodFilter = 'today' | 'week' | 'month' | 'all' | 'custom';

interface AdminSalesAnalyticsProps {
  tenants: Tenant[];
  dateFilteredPaidOrders: Order[];
  selectedTenantId: string;
  onSelectTenantId: (tenantId: string) => void;
  period: ExtendedPeriodFilter;
  startDate: string;
  endDate: string;
  periodLabel: string;
  formatRupiah: (val: number) => string;
}

interface DailyPoint {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  revenue: number;
  orderCount: number;
  itemCount: number;
  qrisRevenue: number;
  cashRevenue: number;
}

export function toLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

function formatDateKeyLabel(dateKey: string, includeYear = false): string {
  const d = parseDateKeyLocal(dateKey);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

function formatCompactRupiah(val: number): string {
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `Rp ${Number.isInteger(jt) ? jt : jt.toFixed(1)}jt`;
  }
  if (val >= 1_000) {
    return `Rp ${Math.round(val / 1_000)}rb`;
  }
  return `Rp ${val}`;
}

function buildDateRangeKeys(startKey: string, endKey: string, maxDays = 45): string[] {
  const start = parseDateKeyLocal(startKey);
  const end = parseDateKeyLocal(endKey);
  if (start.getTime() > end.getTime()) return [];

  const keys: string[] = [];
  const cursor = new Date(start);
  while (cursor.getTime() <= end.getTime() && keys.length < maxDays) {
    keys.push(toLocalDateKey(cursor.getTime()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return keys;
}

export default function AdminSalesAnalytics({
  tenants,
  dateFilteredPaidOrders,
  selectedTenantId,
  onSelectTenantId,
  period,
  startDate,
  endDate,
  periodLabel,
  formatRupiah,
}: AdminSalesAnalyticsProps) {
  const [metricMode, setMetricMode] = useState<'revenue' | 'orders'>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const activeTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) || null,
    [tenants, selectedTenantId]
  );

  // Rank all stalls on the active date filter so Admin always sees which stall is busiest
  const stallRankings = useMemo(() => {
    const stats = tenants.map((t) => {
      let orderCount = 0;
      let portionCount = 0;
      let revenue = 0;

      dateFilteredPaidOrders.forEach((ord) => {
        const sub = ord.tenantOrders.find((to) => to.tenantId === t.id);
        if (!sub) return;
        orderCount += 1;
        revenue += sub.subtotal;
        portionCount += sub.items.reduce((sum, it) => sum + it.quantity, 0);
      });

      return {
        tenant: t,
        orderCount,
        portionCount,
        revenue,
      };
    });

    stats.sort((a, b) => {
      if (b.orderCount !== a.orderCount) return b.orderCount - a.orderCount;
      return b.revenue - a.revenue;
    });

    return stats;
  }, [tenants, dateFilteredPaidOrders]);

  const maxOrderCount = Math.max(1, ...stallRankings.map((s) => s.orderCount));
  const totalOrdersAcrossStalls = stallRankings.reduce((acc, s) => acc + s.orderCount, 0);

  // Build daily points across all stalls (or filtered stall)
  const dailySeries: DailyPoint[] = useMemo(() => {
    const buckets = new Map<
      string,
      { revenue: number; orderCount: number; itemCount: number; qrisRevenue: number; cashRevenue: number }
    >();

    dateFilteredPaidOrders.forEach((ord) => {
      const ts = ord.createdAtTimestamp;
      if (!ts) return;

      let amount = ord.totalAmount;
      let itemQty = ord.tenantOrders.reduce(
        (sum, sub) => sum + sub.items.reduce((s, it) => s + it.quantity, 0),
        0
      );

      if (selectedTenantId !== 'all') {
        const sub = ord.tenantOrders.find((to) => to.tenantId === selectedTenantId);
        if (!sub) return;
        amount = sub.subtotal;
        itemQty = sub.items.reduce((s, it) => s + it.quantity, 0);
      }

      const key = toLocalDateKey(ts);
      const prev = buckets.get(key) || {
        revenue: 0,
        orderCount: 0,
        itemCount: 0,
        qrisRevenue: 0,
        cashRevenue: 0,
      };
      prev.revenue += amount;
      prev.orderCount += 1;
      prev.itemCount += itemQty;
      if (ord.paymentMethod === 'qris') {
        prev.qrisRevenue += amount;
      } else {
        prev.cashRevenue += amount;
      }
      buckets.set(key, prev);
    });

    const todayKey = toLocalDateKey(Date.now());
    let keys: string[] = [];

    if (period === 'custom' && (startDate || endDate)) {
      const sKey = startDate || endDate;
      const eKey = endDate || startDate;
      keys = buildDateRangeKeys(sKey, eKey, 35);
      if (keys.length === 0) {
        keys = Array.from(buckets.keys()).sort();
      }
    } else if (period === 'today') {
      keys = [todayKey];
    } else if (period === 'week') {
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = day === 0 ? 6 : day - 1;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
      keys = buildDateRangeKeys(toLocalDateKey(monday.getTime()), todayKey, 7);
    } else if (period === 'month') {
      const now = new Date();
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      keys = buildDateRangeKeys(toLocalDateKey(firstOfMonth.getTime()), todayKey, 31);
    } else {
      const sortedBucketKeys = Array.from(buckets.keys()).sort();
      if (sortedBucketKeys.length > 0) {
        const firstKey = sortedBucketKeys[0];
        const lastKey = sortedBucketKeys[sortedBucketKeys.length - 1];
        const effectiveEnd = lastKey > todayKey ? lastKey : todayKey;
        const continuous = buildDateRangeKeys(firstKey, effectiveEnd, 31);
        keys = continuous.length > 0 ? continuous : sortedBucketKeys;
      } else {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
        keys = buildDateRangeKeys(toLocalDateKey(sevenDaysAgo.getTime()), todayKey, 7);
      }
    }

    return keys.map((key) => {
      const b = buckets.get(key) || {
        revenue: 0,
        orderCount: 0,
        itemCount: 0,
        qrisRevenue: 0,
        cashRevenue: 0,
      };
      return {
        dateKey: key,
        shortLabel: formatDateKeyLabel(key, false),
        fullLabel: formatDateKeyLabel(key, true),
        ...b,
      };
    });
  }, [dateFilteredPaidOrders, selectedTenantId, period, startDate, endDate]);

  const peakPoint = useMemo(() => {
    if (dailySeries.length === 0) return null;
    const sorted = [...dailySeries].sort((a, b) =>
      metricMode === 'revenue'
        ? b.revenue - a.revenue || b.orderCount - a.orderCount
        : b.orderCount - a.orderCount || b.revenue - a.revenue
    );
    const top = sorted[0];
    if (!top || (top.revenue === 0 && top.orderCount === 0)) return null;
    return top;
  }, [dailySeries, metricMode]);

  const activeHoverPoint =
    hoveredIdx !== null && dailySeries[hoveredIdx]
      ? dailySeries[hoveredIdx]
      : peakPoint;

  // SVG chart dimensions
  const svgW = 680;
  const svgH = 220;
  const padL = 64;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const rawMaxVal = Math.max(
    1,
    ...dailySeries.map((pt) => (metricMode === 'revenue' ? pt.revenue : pt.orderCount))
  );
  const niceMaxVal =
    metricMode === 'revenue'
      ? Math.max(10000, Math.ceil(rawMaxVal / 10000) * 10000)
      : Math.max(4, Math.ceil(rawMaxVal / 2) * 2);

  const coords = dailySeries.map((pt, idx) => {
    const val = metricMode === 'revenue' ? pt.revenue : pt.orderCount;
    const x =
      dailySeries.length === 1
        ? padL + plotW / 2
        : padL + (idx / (dailySeries.length - 1)) * plotW;
    const y = padT + plotH - (val / niceMaxVal) * plotH;
    return { x, y, val, pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const maxXLabels = 7;
  const xLabelStep = Math.max(1, Math.ceil(dailySeries.length / maxXLabels));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Diagram Garis Analitik Penjualan Harian */}
      <div className="lg:col-span-2 bg-white rounded-lg p-4 border border-slate-300 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 pb-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <TrendingUp className="w-4 h-4 text-blue-900 shrink-0" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Grafik Tren Penjualan Harian
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-900 border border-blue-200">
                {activeTenant ? `Stan: ${activeTenant.name}` : 'Seluruh Kantin SBC'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau tanggal paling laris pada periode <strong>{periodLabel}</strong>. Arahkan kursor atau ketuk titik tanggal untuk detail.
            </p>
          </div>

          <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setMetricMode('revenue')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                metricMode === 'revenue'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Omzet (Rp)
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('orders')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                metricMode === 'orders'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Jumlah Order
            </button>
          </div>
        </div>

        {/* Highlight Peak Date & Active Hover Details */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
          {peakPoint ? (
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-slate-700">
                Tanggal Terlaris:{' '}
                <strong className="text-blue-950">{peakPoint.fullLabel}</strong>{' '}
                <span className="text-emerald-700 font-bold">
                  ({formatRupiah(peakPoint.revenue)} • {peakPoint.orderCount} transaksi)
                </span>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-slate-500">
              <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Belum ada transaksi lunas pada rentang tanggal ini.</span>
            </div>
          )}

          {activeHoverPoint && (
            <div className="text-[11px] text-slate-600 font-semibold">
              {hoveredIdx !== null ? 'Fokus ' : 'Puncak '}
              <span className="text-slate-900 font-bold">{activeHoverPoint.shortLabel}</span>:{' '}
              <span className="text-blue-900 font-bold">
                {formatRupiah(activeHoverPoint.revenue)}
              </span>{' '}
              ({activeHoverPoint.orderCount} order / {activeHoverPoint.itemCount} porsi)
            </div>
          )}
        </div>

        {/* Responsive SVG Line Chart */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-56 min-w-[460px] select-none"
            role="img"
            aria-label="Diagram garis tren penjualan harian kantin"
          >
            <defs>
              <linearGradient id="sbcSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines & Y-Axis Ticks */}
            {yTicks.map((ratio) => {
              const yPos = padT + plotH - ratio * plotH;
              const tickVal = Math.round(niceMaxVal * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={yPos}
                    x2={svgW - padR}
                    y2={yPos}
                    stroke={ratio === 0 ? '#94a3b8' : '#e2e8f0'}
                    strokeDasharray={ratio === 0 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={yPos + 4}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="600"
                    fill="#64748b"
                  >
                    {metricMode === 'revenue' ? formatCompactRupiah(tickVal) : `${tickVal}`}
                  </text>
                </g>
              );
            })}

            {/* Area Fill */}
            {areaPath && <path d={areaPath} fill="url(#sbcSalesAreaGrad)" />}

            {/* Main Trend Line */}
            {coords.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke="#1e3a8a"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data Points & X-Axis Labels */}
            {coords.map((c, idx) => {
              const showXLabel =
                idx === 0 || idx === coords.length - 1 || idx % xLabelStep === 0;
              const isPeak = peakPoint?.dateKey === c.pt.dateKey;
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={c.pt.dateKey}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => setHoveredIdx(idx)}
                >
                  {/* Invisible wider hit target for easy hover/tap */}
                  <rect
                    x={c.x - 14}
                    y={padT}
                    width={28}
                    height={plotH + padB}
                    fill="transparent"
                  />

                  {(isHovered || isPeak) && c.val > 0 && (
                    <line
                      x1={c.x}
                      y1={padT}
                      x2={c.x}
                      y2={padT + plotH}
                      stroke={isPeak ? '#f59e0b' : '#93c5fd'}
                      strokeDasharray="3 3"
                      strokeWidth={1.2}
                    />
                  )}

                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isHovered ? 6 : isPeak && c.val > 0 ? 5 : 3.5}
                    fill={isPeak && c.val > 0 ? '#f59e0b' : c.val > 0 ? '#1e3a8a' : '#cbd5e1'}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />

                  {showXLabel && (
                    <text
                      x={c.x}
                      y={svgH - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isPeak ? '700' : '600'}
                      fill={isPeak ? '#1e3a8a' : '#64748b'}
                    >
                      {c.pt.shortLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Peringkat Kantin Paling Rame */}
      <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs space-y-3 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Kantin Paling Rame
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Urutan stan terlaris ({periodLabel}). Klik stan untuk memfilter omzetnya.
              </p>
            </div>
            {selectedTenantId !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectTenantId('all')}
                className="text-[11px] font-bold text-blue-800 hover:underline shrink-0 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {stallRankings.map((item, idx) => {
              const barPct =
                item.orderCount === 0 ? 0 : Math.max(8, Math.round((item.orderCount / maxOrderCount) * 100));
              const sharePct =
                totalOrdersAcrossStalls > 0
                  ? Math.round((item.orderCount / totalOrdersAcrossStalls) * 100)
                  : 0;
              const isSelected = selectedTenantId === item.tenant.id;
              const isLeader = idx === 0 && item.orderCount > 0;

              return (
                <button
                  key={item.tenant.id}
                  type="button"
                  onClick={() =>
                    onSelectTenantId(isSelected ? 'all' : item.tenant.id)
                  }
                  className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 border-blue-700 ring-1 ring-blue-700'
                      : isLeader
                        ? 'bg-amber-50/60 border-amber-300 hover:bg-amber-50'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                          isLeader
                            ? 'bg-amber-400 text-blue-950'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-base shrink-0">{item.tenant.avatar}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {item.tenant.name}
                          </span>
                          {isLeader && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 shrink-0">
                              Terlaris
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 block">
                          {item.orderCount} order ({sharePct}%) • {item.portionCount} porsi
                        </span>
                      </div>
                    </div>

                    <span className="text-xs font-black text-blue-950 shrink-0">
                      {formatRupiah(item.revenue)}
                    </span>
                  </div>

                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isLeader ? 'bg-amber-500' : 'bg-blue-800'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span className="flex items-center gap-1">
            <Store className="w-3.5 h-3.5 text-slate-400" />
            Total sub-order lunas:
          </span>
          <strong className="text-slate-900">{totalOrdersAcrossStalls} order</strong>
        </div>
      </div>
    </div>
  );
}
