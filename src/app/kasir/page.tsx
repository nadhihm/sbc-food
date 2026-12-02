'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { TENANTS } from '@/data/mockData';
import {
  useCart,
  getOrderDeadlineMs,
  formatCountdownMs,
} from '@/context/CartContext';
import {
  Banknote,
  QrCode,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  User,
  LogOut,
  Eye,
  EyeOff,
  KeyRound,
  GraduationCap,
  Search,
  Store,
  TrendingUp,
  Bell,
  Volume2,
  VolumeX,
  Cloud,
  Download,
  ClipboardCopy,
  Check,
  Loader2,
  ShieldCheck,
  MapPin,
  Wallet,
  XCircle,
} from 'lucide-react';

interface CashierSession {
  username: string;
  fullName: string;
  role: 'kasir' | 'admin_blu';
  roleLabel: string;
  counter: string;
}

const STORAGE_KEY_KASIR_AUTH = 'sbc_kasir_auth_v1';
const STORAGE_KEY_KASIR_ANNOUNCED = 'sbc_kasir_announced_orders_v1';

let kasirAudioCtx: AudioContext | null = null;

function getKasirAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!kasirAudioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      kasirAudioCtx = new AudioCtx();
    }
  }
  return kasirAudioCtx;
}

async function unlockKasirAudio() {
  const ctx = getKasirAudioContext();
  if (ctx && ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Ignore before gesture
    }
  }
}

async function playKasirChime(kind: 'new_cash' | 'verified') {
  try {
    const ctx = getKasirAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const notes = kind === 'new_cash' ? [587.33, 880] : [783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const startTime = ctx.currentTime + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.32, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.45);
    });
  } catch {
    // Audio playback fallback
  }
}

export default function KasirPortalPage() {
  const [currentUser, setCurrentUser] = useState<CashierSession | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'loket' | 'laporan'>('loket');
  const [paymentFilter, setPaymentFilter] = useState<'pending' | 'lunas' | 'dibatalkan' | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [cashTenderedMap, setCashTenderedMap] = useState<Record<string, string>>({});
  const [bluFeePercent, setBluFeePercent] = useState<number>(10);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [copiedRecap, setCopiedRecap] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const knownPendingCashRef = useRef<Set<string> | null>(null);

  const { orders, confirmOrderPayment, cancelOrder, syncStatus, isOrdersReady } = useCart();

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_KASIR_AUTH);
      if (saved) {
        const parsed = JSON.parse(saved) as CashierSession;
        if (parsed && parsed.username) {
          setCurrentUser(parsed);
        }
      }
    } catch {
      // Fallback
    }
  }, []);

  useEffect(() => {
    const handleUnlock = () => {
      unlockKasirAudio();
    };
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(''), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    setUsernameError('');
    setPasswordError('');

    const cleanUser = usernameInput.trim().toLowerCase();
    const rawPass = passwordInput;

    let hasEmpty = false;
    if (!cleanUser) {
      setUsernameError('Username kasir/BLU wajib diisi.');
      hasEmpty = true;
    }
    if (!rawPass.trim()) {
      setPasswordError('Password wajib diisi.');
      hasEmpty = true;
    }
    if (hasEmpty) {
      setLoginError('Harap lengkapi username dan password terlebih dahulu.');
      return;
    }

    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/kasir/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password: rawPass }),
      });

      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.user) {
        setLoginError(data?.message || 'Username atau password salah. Akses ditolak.');
        return;
      }

      unlockKasirAudio();
      setCurrentUser(data.user);
      try {
        localStorage.setItem(STORAGE_KEY_KASIR_AUTH, JSON.stringify(data.user));
      } catch {
        // Fallback
      }
    } catch {
      setLoginError('Gagal menghubungi server otentikasi kasir.');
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
    knownPendingCashRef.current = null;
    try {
      localStorage.removeItem(STORAGE_KEY_KASIR_AUTH);
    } catch {
      // Fallback
    }
  };

  const pendingCashOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'menunggu_pembayaran'),
    [orders]
  );

  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'lunas'),
    [orders]
  );

  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'dibatalkan'),
    [orders]
  );

  // Notify cashier when a brand-new unpaid cash order arrives
  useEffect(() => {
    if (!currentUser || !isOrdersReady) return;

    let persisted = new Set<string>();
    try {
      const raw = localStorage.getItem(STORAGE_KEY_KASIR_ANNOUNCED);
      if (raw) persisted = new Set(JSON.parse(raw) as string[]);
    } catch {
      // Fallback
    }

    const currentIds = new Set(pendingCashOrders.map((o) => o.id));

    if (knownPendingCashRef.current === null) {
      knownPendingCashRef.current = currentIds;
      try {
        const merged = Array.from(new Set([...persisted, ...currentIds])).slice(-150);
        localStorage.setItem(STORAGE_KEY_KASIR_ANNOUNCED, JSON.stringify(merged));
      } catch {
        // Fallback
      }
      return;
    }

    const newlyArrived = pendingCashOrders.filter(
      (o) => !knownPendingCashRef.current?.has(o.id) && !persisted.has(o.id)
    );

    if (newlyArrived.length > 0) {
      if (soundEnabled) playKasirChime('new_cash');
      showToast(
        `Tagihan tunai baru masuk: ${newlyArrived[0].customerName} (${newlyArrived[0].id})`
      );
    }

    knownPendingCashRef.current = currentIds;
    try {
      const merged = Array.from(new Set([...persisted, ...currentIds])).slice(-150);
      localStorage.setItem(STORAGE_KEY_KASIR_ANNOUNCED, JSON.stringify(merged));
    } catch {
      // Fallback
    }
  }, [pendingCashOrders, currentUser, isOrdersReady, soundEnabled, showToast]);

  const filteredOrders = useMemo(() => {
    const base =
      paymentFilter === 'pending'
        ? pendingCashOrders
        : paymentFilter === 'lunas'
          ? paidOrders
          : paymentFilter === 'dibatalkan'
            ? cancelledOrders
            : orders;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.tableNumber.toLowerCase().includes(q)
    );
  }, [orders, pendingCashOrders, paidOrders, cancelledOrders, paymentFilter, searchQuery]);

  const totalPendingAmount = useMemo(
    () => pendingCashOrders.reduce((acc, o) => acc + o.totalAmount, 0),
    [pendingCashOrders]
  );

  const qrisPaidAmount = useMemo(
    () =>
      paidOrders
        .filter((o) => o.paymentMethod === 'qris')
        .reduce((acc, o) => acc + o.totalAmount, 0),
    [paidOrders]
  );

  const cashPaidAmount = useMemo(
    () =>
      paidOrders
        .filter((o) => o.paymentMethod === 'tunai_kasir')
        .reduce((acc, o) => acc + o.totalAmount, 0),
    [paidOrders]
  );

  const totalPaidAmount = qrisPaidAmount + cashPaidAmount;
  const totalBluShare = Math.round((totalPaidAmount * bluFeePercent) / 100);
  const totalTenantNet = totalPaidAmount - totalBluShare;

  const tenantBreakdown = useMemo(() => {
    return TENANTS.map((tenant) => {
      let txCount = 0;
      let qrisTotal = 0;
      let cashPaidTotal = 0;
      let cashPendingTotal = 0;

      orders.forEach((ord) => {
        if (ord.paymentStatus === 'dibatalkan') return;
        const sub = ord.tenantOrders.find((to) => to.tenantId === tenant.id);
        if (!sub) return;
        txCount += 1;
        if (ord.paymentStatus === 'lunas') {
          if (ord.paymentMethod === 'qris') {
            qrisTotal += sub.subtotal;
          } else {
            cashPaidTotal += sub.subtotal;
          }
        } else {
          cashPendingTotal += sub.subtotal;
        }
      });

      const paidTotal = qrisTotal + cashPaidTotal;
      const bluFee = Math.round((paidTotal * bluFeePercent) / 100);
      const netForTenant = paidTotal - bluFee;

      return {
        ...tenant,
        txCount,
        qrisTotal,
        cashPaidTotal,
        cashPendingTotal,
        paidTotal,
        bluFee,
        netForTenant,
      };
    });
  }, [orders, bluFeePercent]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleConfirmCashPayment = (orderId: string, customerName: string) => {
    confirmOrderPayment(orderId);
    if (soundEnabled) playKasirChime('verified');
    showToast(`Pembayaran tunai ${orderId} (${customerName}) LUNAS. Tiket dapur otomatis terbuka!`);
  };

  const handleCopyBluSummary = () => {
    const lines = [
      `LAPORAN KEUANGAN SENTRAL BLU - SBC FOOD UIN RADEN FATAH`,
      `Petugas: ${currentUser?.fullName || 'Admin BLU'}`,
      `Total Transaksi Lunas: ${paidOrders.length} transaksi`,
      `Omzet QRIS Sentral: ${formatRupiah(qrisPaidAmount)}`,
      `Omzet Tunai Loket: ${formatRupiah(cashPaidAmount)}`,
      `Total Omzet Kotor Lunas: ${formatRupiah(totalPaidAmount)}`,
      `Setoran Operasional BLU (${bluFeePercent}%): ${formatRupiah(totalBluShare)}`,
      `Hak Bersih Seluruh Tenant (${100 - bluFeePercent}%): ${formatRupiah(totalTenantNet)}`,
      `--- RINCIAN PER STAN ---`,
      ...tenantBreakdown.map(
        (t) =>
          `${t.name}: Omzet ${formatRupiah(t.paidTotal)} | Hak Stan ${formatRupiah(t.netForTenant)} | BLU ${formatRupiah(t.bluFee)}`
      ),
    ];

    try {
      navigator.clipboard.writeText(lines.join('\n'));
      setCopiedRecap(true);
      setTimeout(() => setCopiedRecap(false), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Stan',
      'Lokasi',
      'Jumlah Sub-Order',
      'QRIS Lunas (Rp)',
      'Tunai Lunas (Rp)',
      'Total Omzet Lunas (Rp)',
      `Hak Stan ${100 - bluFeePercent}% (Rp)`,
      `Setoran BLU ${bluFeePercent}% (Rp)`,
      'Menunggu Bayar (Rp)',
    ];

    const rows = tenantBreakdown.map((t) => [
      `"${t.name}"`,
      `"${t.location}"`,
      t.txCount,
      t.qrisTotal,
      t.cashPaidTotal,
      t.paidTotal,
      t.netForTenant,
      t.bluFee,
      t.cashPendingTotal,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-blu-sbc-food-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col justify-center items-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-xl border border-slate-300 p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-blue-950 rounded-xl flex items-center justify-center text-white mx-auto mb-3 shadow-md">
              <Wallet className="w-7 h-7 text-blue-100" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-blue-50 text-blue-900 text-xs font-bold mb-2 border border-blue-200">
              <GraduationCap className="w-3.5 h-3.5 text-blue-700" />
              <span>KASIR SENTRAL & ADMIN BLU UIN RF</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-blue-950">
              Login Portal Kasir BLU
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Otoritas khusus verifikasi pembayaran tunai & pelaporan omzet Sentra SBC Food.
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-400 rounded-lg text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Username Kasir / BLU
              </label>
              <div className="relative">
                <User
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    usernameError ? 'text-red-500' : 'text-slate-400'
                  }`}
                />
                <input
                  type="text"
                  autoComplete="username"
                  placeholder="Masukkan username petugas"
                  value={usernameInput}
                  onChange={(e) => {
                    setUsernameInput(e.target.value);
                    if (usernameError) setUsernameError('');
                    if (loginError) setLoginError('');
                  }}
                  className={`w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-lg focus:outline-none focus:ring-2 transition ${
                    usernameError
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
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    passwordError ? 'text-red-500' : 'text-slate-400'
                  }`}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan password petugas"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError('');
                    if (loginError) setLoginError('');
                  }}
                  className={`w-full pl-9 pr-10 py-2.5 text-xs sm:text-sm rounded-lg focus:outline-none focus:ring-2 transition ${
                    passwordError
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
              className="w-full py-3 bg-blue-950 hover:bg-blue-900 text-white font-extrabold text-xs sm:text-sm rounded-lg shadow-sm transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi Otoritas BLU...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Masuk ke Loket Kasir Sentral</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Hanya kasir resmi Sentra SBC Food & Admin Keuangan BLU UIN Raden Fatah yang berwenang mengesahkan transaksi tunai.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-blue-950 text-white border-b border-blue-900 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center border border-blue-800 shrink-0">
              <Wallet className="w-5 h-5 text-blue-200" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-sm sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
                  Kasir Sentral SBC
                </h1>
                <span className="text-[10px] font-bold bg-blue-800 text-blue-200 px-1.5 sm:px-2 py-0.5 rounded border border-blue-700 whitespace-nowrap shrink-0">
                  {currentUser.role === 'admin_blu' ? 'ADMIN BLU' : 'LOKET KASIR'}
                </span>
              </div>
              <p className="text-[11px] text-blue-200 truncate">
                {currentUser.fullName} ({currentUser.counter})
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 border-t border-blue-900/80 sm:pt-0 sm:border-t-0 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) {
                  playKasirChime('verified');
                  showToast('Notifikasi suara kasir diaktifkan.');
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                soundEnabled
                  ? 'bg-blue-900 border-blue-700 text-blue-100 hover:bg-blue-800'
                  : 'bg-slate-800 border-slate-600 text-slate-400 hover:text-white'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span>{soundEnabled ? 'Suara On' : 'Bisu'}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-rose-200 hover:text-white border border-rose-700 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full px-4 py-4 space-y-4">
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

        {/* Overview Banner */}
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-lg p-4 sm:p-5 border border-blue-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-800/80 text-blue-200 text-xs font-bold border border-blue-700">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                <span>{currentUser.roleLabel}</span>
              </div>
              {syncStatus === 'connected' && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-900/70 text-emerald-200 text-[10px] font-bold border border-emerald-500/60">
                  <Cloud className="w-3 h-3 text-emerald-300" />
                  <span>Supabase Realtime Aktif</span>
                </div>
              )}
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white">
              Loket Pembayaran Terpusat & Keuangan BLU
            </h2>
            <p className="text-xs text-blue-200 mt-0.5">
              Verifikasi pembayaran tunai mahasiswa di sini untuk otomatis membuka tiket masak di layar dapur stan.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3">
            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3 sm:px-4 py-2.5 text-center">
              <span className="text-[10px] text-amber-200 block font-bold uppercase tracking-wider">
                Menunggu Bayar Tunai
              </span>
              <span className="text-lg sm:text-xl font-black text-amber-300">
                {pendingCashOrders.length} Antrean
              </span>
            </div>

            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3 sm:px-4 py-2.5 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                Omzet Lunas Sentra
              </span>
              <span className="text-lg sm:text-xl font-black text-emerald-300">
                {formatRupiah(totalPaidAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-lg border border-slate-300 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('loket')}
            className={`py-2.5 px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'loket'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Banknote className="w-4 h-4 shrink-0" />
            <span>Loket Pembayaran Tunai</span>
            {pendingCashOrders.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === 'loket' ? 'bg-amber-400 text-blue-950' : 'bg-red-100 text-red-700'
                }`}
              >
                {pendingCashOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('laporan')}
            className={`py-2.5 px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'laporan'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>Rekap Omzet & Bagi Hasil BLU</span>
          </button>
        </div>

        {/* TAB 1: LOKET PEMBAYARAN TUNAI */}
        {activeTab === 'loket' && (
          <div className="space-y-4">
            {/* Search & Filter Row */}
            <div className="bg-white rounded-lg p-3.5 border border-slate-300 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setPaymentFilter('pending')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    paymentFilter === 'pending'
                      ? 'bg-red-700 text-white border-red-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Menunggu Bayar ({pendingCashOrders.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentFilter('lunas')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    paymentFilter === 'lunas'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Sudah Lunas ({paidOrders.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentFilter('dibatalkan')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    paymentFilter === 'dibatalkan'
                      ? 'bg-slate-700 text-white border-slate-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Dibatalkan ({cancelledOrders.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentFilter('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
                    paymentFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Semua ({orders.length})
                </button>
              </div>

              <div className="relative md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode pesanan, nama, meja..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 text-slate-800"
                />
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-lg border border-slate-300 p-12 text-center shadow-xs">
                <Banknote className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  {paymentFilter === 'pending'
                    ? 'Tidak Ada Tagihan Tunai Menunggu'
                    : 'Belum Ada Transaksi'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {paymentFilter === 'pending'
                    ? 'Semua pesanan tunai sudah lunas atau belum ada mahasiswa yang memilih pembayaran tunai di kasir.'
                    : 'Data transaksi dari seluruh stan akan otomatis tampil di sini.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredOrders.map((ord) => {
                  const isPaid = ord.paymentStatus === 'lunas';
                  const isCancelled = ord.paymentStatus === 'dibatalkan';
                  const isPending = ord.paymentStatus === 'menunggu_pembayaran';
                  const remainingMs = Math.max(0, getOrderDeadlineMs(ord) - nowMs);
                  const isUrgent = isPending && remainingMs < 2 * 60 * 1000;

                  const cashStr = cashTenderedMap[ord.id] || '';
                  const cashNumeric = Number(cashStr.replace(/\D/g, '')) || 0;
                  const changeAmount = cashNumeric - ord.totalAmount;
                  const isUnderpaid = cashStr !== '' && changeAmount < 0;

                  return (
                    <div
                      key={ord.id}
                      className={`bg-white rounded-lg border-2 shadow-xs overflow-hidden flex flex-col justify-between ${
                        isCancelled
                          ? 'border-slate-300 opacity-75'
                          : isPending
                            ? 'border-red-400'
                            : 'border-slate-300'
                      }`}
                    >
                      {/* Header */}
                      <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono font-black text-blue-950 bg-blue-100 px-2 py-0.5 rounded">
                              {ord.id}
                            </span>
                            <span className="text-xs text-slate-500">{ord.createdAt}</span>
                          </div>
                          <h3 className="text-sm sm:text-base font-black text-slate-900 mt-1">
                            {ord.customerName}
                          </h3>
                          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-800" />
                            <span>
                              {ord.tableNumber === 'Takeaway'
                                ? 'Bungkus (Takeaway)'
                                : `Meja ${ord.tableNumber}`}
                            </span>
                          </div>
                          {isPending && (
                            <div className="mt-1.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded border ${
                                  isUrgent
                                    ? 'bg-red-100 text-red-700 border-red-300'
                                    : 'bg-amber-100 text-amber-900 border-amber-300'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                <span>
                                  {ord.paymentMethod === 'qris' ? 'QRIS' : 'Tunai'} • Sisa{' '}
                                  {formatCountdownMs(remainingMs)}
                                </span>
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          {isCancelled ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black text-slate-700 bg-slate-200 px-2.5 py-1 rounded border border-slate-300">
                              <XCircle className="w-3.5 h-3.5 text-slate-600" />
                              <span>DIBATALKAN</span>
                            </span>
                          ) : isPaid ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                              <span>
                                {ord.paymentMethod === 'qris' ? 'LUNAS (QRIS)' : 'LUNAS (TUNAI)'}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black text-red-700 bg-red-100 px-2.5 py-1 rounded border border-red-300">
                              <Lock className="w-3.5 h-3.5 text-red-600" />
                              <span>BELUM BAYAR</span>
                            </span>
                          )}
                          <p className="text-lg font-black text-blue-950 mt-1.5">
                            {formatRupiah(ord.totalAmount)}
                          </p>
                        </div>
                      </div>

                      {/* Multi-tenant breakdown */}
                      <div className="p-4 space-y-2.5 flex-1">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                          Rincian Pesanan Lintas Stan:
                        </span>

                        {ord.tenantOrders.map((sub) => (
                          <div
                            key={`${ord.id}-${sub.tenantId}`}
                            className="bg-slate-50 border border-slate-200 rounded-lg p-3"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                                <Store className="w-3.5 h-3.5 text-blue-900" />
                                <span>{sub.tenantName}</span>
                                <span className="bg-blue-950 text-white font-black text-[10px] px-1.5 py-0.5 rounded">
                                  {sub.queueNumber}
                                </span>
                              </div>
                              <span className="text-xs font-extrabold text-blue-950">
                                {formatRupiah(sub.subtotal)}
                              </span>
                            </div>

                            <ul className="space-y-1 text-xs text-slate-600">
                              {sub.items.map((it, idx) => (
                                <li key={idx} className="flex justify-between">
                                  <span>
                                    <strong>{it.quantity}x</strong> {it.menuName}
                                    {it.notes ? ` (${it.notes})` : ''}
                                  </span>
                                  <span>{formatRupiah(it.price * it.quantity)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>

                      {/* POS Action Area */}
                      <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
                        {isCancelled ? (
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 bg-slate-200 border border-slate-300 px-3 py-2 rounded-lg">
                            <span>
                              {ord.cancelReason === 'manual'
                                ? 'Pesanan dibatalkan (tidak diproses dapur)'
                                : 'Pesanan kedaluwarsa otomatis (melewati batas waktu bayar)'}
                            </span>
                            <XCircle className="w-4 h-4 text-slate-500 shrink-0" />
                          </div>
                        ) : isPending ? (
                          <>
                            {/* Cash Received & Change Calculator */}
                            {ord.paymentMethod === 'tunai_kasir' && (
                              <div className="bg-white border border-slate-300 rounded-lg p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-700">
                                    Uang Diterima:
                                  </span>
                                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                                    {[
                                      { label: 'Pas', val: ord.totalAmount },
                                      { label: '20rb', val: 20000 },
                                      { label: '50rb', val: 50000 },
                                      { label: '100rb', val: 100000 },
                                    ].map((preset) => (
                                      <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() =>
                                          setCashTenderedMap((prev) => ({
                                            ...prev,
                                            [ord.id]: String(preset.val),
                                          }))
                                        }
                                        className="px-2 py-1 text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded cursor-pointer"
                                      >
                                        {preset.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-3">
                                  <input
                                    type="number"
                                    min={0}
                                    placeholder="Nominal uang tunai..."
                                    value={cashStr}
                                    onChange={(e) =>
                                      setCashTenderedMap((prev) => ({
                                        ...prev,
                                        [ord.id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 px-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-blue-900 text-slate-900"
                                  />
                                  <div className="text-right shrink-0">
                                    <span className="text-[10px] text-slate-500 block font-semibold">
                                      Kembalian
                                    </span>
                                    <span
                                      className={`text-xs font-black ${
                                        cashStr === ''
                                          ? 'text-slate-400'
                                          : changeAmount >= 0
                                            ? 'text-emerald-700'
                                            : 'text-red-600'
                                      }`}
                                    >
                                      {cashStr === ''
                                        ? '-'
                                        : changeAmount >= 0
                                          ? formatRupiah(changeAmount)
                                          : `Kurang ${formatRupiah(Math.abs(changeAmount))}`}
                                    </span>
                                  </div>
                                </div>

                                {isUnderpaid && (
                                  <p className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Uang tunai diterima kurang dari total tagihan.</span>
                                  </p>
                                )}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  cancelOrder(ord.id, 'manual');
                                  showToast(`Pesanan ${ord.id} (${ord.customerName}) dibatalkan.`);
                                }}
                                className="sm:col-span-1 py-2.5 px-3 bg-white hover:bg-red-50 text-red-700 border border-red-300 font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-4 h-4 shrink-0" />
                                <span>Batalkan</span>
                              </button>

                              <button
                                type="button"
                                disabled={ord.paymentMethod === 'tunai_kasir' && isUnderpaid}
                                onClick={() => handleConfirmCashPayment(ord.id, ord.customerName)}
                                className="sm:col-span-2 py-2.5 px-3 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-extrabold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>
                                  {ord.paymentMethod === 'qris'
                                    ? 'Verifikasi QRIS Lunas'
                                    : `Terima Tunai & Lunas (${formatRupiah(ord.totalAmount)})`}
                                </span>
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">
                            <span>Pembayaran terverifikasi — diteruskan ke dapur stan</span>
                            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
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

        {/* TAB 2: REKAP OMZET & BAGI HASIL BLU */}
        {activeTab === 'laporan' && (
          <div className="space-y-4">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Total Omzet Lunas
                  </span>
                  <TrendingUp className="w-4 h-4 text-blue-900" />
                </div>
                <p className="text-xl font-black text-blue-950">
                  {formatRupiah(totalPaidAmount)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Dari {paidOrders.length} transaksi lunas
                </span>
              </div>

              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    QRIS Sentral (Lunas)
                  </span>
                  <QrCode className="w-4 h-4 text-blue-800" />
                </div>
                <p className="text-xl font-black text-blue-900">
                  {formatRupiah(qrisPaidAmount)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Otomatis masuk kas rekening BLU
                </span>
              </div>

              <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Tunai Loket (Lunas)
                  </span>
                  <Banknote className="w-4 h-4 text-emerald-700" />
                </div>
                <p className="text-xl font-black text-emerald-700">
                  {formatRupiah(cashPaidAmount)}
                </p>
                <span className="text-[11px] text-slate-500">
                  Menunggu bayar: {formatRupiah(totalPendingAmount)}
                </span>
              </div>

              <div className="bg-blue-950 text-white rounded-lg p-4 border border-blue-900 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-blue-200 uppercase tracking-wider">
                    Hak Pengelola BLU ({bluFeePercent}%)
                  </span>
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                </div>
                <p className="text-xl font-black text-amber-300">
                  {formatRupiah(totalBluShare)}
                </p>
                <span className="text-[11px] text-blue-200">
                  Hak bersih tenant: {formatRupiah(totalTenantNet)}
                </span>
              </div>
            </div>

            {/* Fee Split Selector & Export Actions */}
            <div className="bg-white rounded-lg p-4 border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs font-bold text-slate-700">
                  Skema Bagi Hasil BLU:
                </span>
                {[5, 10, 15].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setBluFeePercent(pct)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      bluFeePercent === pct
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {100 - pct}% Stan : {pct}% BLU
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyBluSummary}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedRecap ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>Salin Ringkasan</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh CSV Excel</span>
                </button>
              </div>
            </div>

            {/* Per-Tenant Settlement Table */}
            <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Rekap Pendapatan & Penyelesaian Bagi Hasil Per Stan
                </h3>
                <p className="text-xs text-slate-500">
                  Rincian setoran masing-masing mitra kantin SBC UIN Raden Fatah Palembang.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-4 font-bold">Nama Stan</th>
                      <th className="py-3 px-3 font-bold text-center">Order</th>
                      <th className="py-3 px-3 font-bold text-right">QRIS Lunas</th>
                      <th className="py-3 px-3 font-bold text-right">Tunai Lunas</th>
                      <th className="py-3 px-3 font-bold text-right">Total Lunas</th>
                      <th className="py-3 px-3 font-bold text-right">
                        Hak Stan ({100 - bluFeePercent}%)
                      </th>
                      <th className="py-3 px-4 font-bold text-right">
                        Setoran BLU ({bluFeePercent}%)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {tenantBreakdown.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{t.avatar}</span>
                            <div>
                              <span className="font-bold text-slate-900 block">{t.name}</span>
                              <span className="text-[11px] text-slate-500">{t.location}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-700">
                          {t.txCount}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-blue-900">
                          {formatRupiah(t.qrisTotal)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-700">
                          {formatRupiah(t.cashPaidTotal)}
                        </td>
                        <td className="py-3 px-3 text-right font-black text-slate-900">
                          {formatRupiah(t.paidTotal)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-800">
                          {formatRupiah(t.netForTenant)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-blue-950">
                          {formatRupiah(t.bluFee)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
