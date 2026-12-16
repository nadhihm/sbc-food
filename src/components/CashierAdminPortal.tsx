'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { CartItem, MenuItem, Order, Tenant } from '@/types';
import {
  useCart,
  getOrderDeadlineMs,
  formatCountdownMs,
} from '@/context/CartContext';
import { supabase } from '@/lib/supabase';
import { formatThousandsInput } from '@/lib/menuHelpers';
import RupiahPriceInput from '@/components/RupiahPriceInput';
import MenuPhotoField from '@/components/MenuPhotoField';
import StrongPasswordField, { evaluateStrongPassword } from '@/components/StrongPasswordField';
import AdminReviewModerationSection from '@/components/AdminReviewModerationSection';
import AdminQrTableSection from '@/components/AdminQrTableSection';
import AdminSalesAnalytics, { ExtendedPeriodFilter } from '@/components/AdminSalesAnalytics';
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
  Download,
  ClipboardCopy,
  Check,
  Loader2,
  ShieldCheck,
  MapPin,
  Wallet,
  XCircle,
  Printer,
  Plus,
  Minus,
  ShoppingBag,
  Trash2,
  SlidersHorizontal,
  X,
  History,
  Calendar,
  Utensils,
  Users,
  Pencil,
  PackageCheck,
  PackageX,
  MessageSquare,
} from 'lucide-react';

interface CashierSession {
  username: string;
  fullName: string;
  role: 'kasir' | 'admin_blu';
  roleLabel: string;
  counter: string;
}

interface AuditEntry {
  orderId: string;
  customerName: string;
  verifiedBy: string;
  verifiedRole: string;
  verifiedAt: string;
  paymentMethod: 'qris' | 'tunai_kasir';
  totalAmount: number;
  cashReceived?: number;
  changeAmount?: number;
}

interface PortalUserRow {
  account_type: 'cashier' | 'tenant';
  username: string;
  display_name: string;
  role: 'kasir' | 'admin_blu' | 'stan';
  location_label: string;
  tenant_id: string | null;
}

type DatePeriodFilter = ExtendedPeriodFilter;

const PERIOD_OPTIONS: Array<{ id: Exclude<DatePeriodFilter, 'custom'>; label: string }> = [
  { id: 'today', label: 'Hari Ini' },
  { id: 'week', label: 'Minggu Ini' },
  { id: 'month', label: 'Bulan Ini' },
  { id: 'all', label: 'Semua' },
];

function parseDateInputMs(dateStr: string, endOfDay = false): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [y, m, d] = parts;
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function formatShortDateInput(dateStr: string): string {
  const ms = parseDateInputMs(dateStr, false);
  if (ms === null) return dateStr;
  return new Date(ms).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getPeriodLabel(period: DatePeriodFilter, startDate = '', endDate = ''): string {
  if (period === 'custom') {
    if (startDate && endDate && startDate !== endDate) {
      const [first, second] = startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
      return `${formatShortDateInput(first)} – ${formatShortDateInput(second)}`;
    }
    if (startDate || endDate) {
      return formatShortDateInput(startDate || endDate);
    }
    return 'Rentang Tanggal';
  }
  return PERIOD_OPTIONS.find((p) => p.id === period)?.label || 'Semua';
}

function matchesPeriodFilter(
  timestampMs: number | undefined,
  period: DatePeriodFilter,
  startDate = '',
  endDate = ''
): boolean {
  if (period === 'all') return true;
  if (!timestampMs) return false;

  if (period === 'custom') {
    const rawStart = startDate || endDate;
    const rawEnd = endDate || startDate;
    if (!rawStart && !rawEnd) return true;
    const minStr = rawStart <= rawEnd ? rawStart : rawEnd;
    const maxStr = rawStart <= rawEnd ? rawEnd : rawStart;
    const startMs = parseDateInputMs(minStr, false);
    const endMs = parseDateInputMs(maxStr, true);
    if (startMs !== null && timestampMs < startMs) return false;
    if (endMs !== null && timestampMs > endMs) return false;
    return true;
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (period === 'today') return timestampMs >= startOfToday;
  if (period === 'week') {
    const day = now.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    const startOfWeek = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - diffToMonday
    ).getTime();
    return timestampMs >= startOfWeek;
  }
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  return timestampMs >= startOfMonth;
}

function getOrderAmountForTenant(ord: Order, tenantId: string): number {
  if (tenantId === 'all') return ord.totalAmount;
  return ord.tenantOrders.find((to) => to.tenantId === tenantId)?.subtotal || 0;
}

function formatAuditDateTime(timestampMs: number | undefined, fallbackTime: string): string {
  if (!timestampMs) return fallbackTime;
  return (
    new Date(timestampMs).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  );
}

function PeriodFilterBar({
  value,
  onChange,
}: {
  value: DatePeriodFilter;
  onChange: (next: DatePeriodFilter) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      {PERIOD_OPTIONS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`px-2.5 py-1 rounded-md text-xs font-bold border transition cursor-pointer ${
            value === opt.id
              ? 'bg-blue-900 text-white border-blue-900'
              : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const TENANT_AVATAR_PRESETS = ['🍗', '🍲', '🥤', '☕', '🍜', '🥟', '🍱', '🍰'];

const STORAGE_KEY_KASIR_AUTH = 'sbc_kasir_auth_v1';
const STORAGE_KEY_KASIR_ANNOUNCED = 'sbc_kasir_announced_orders_v1';
const STORAGE_KEY_KASIR_AUDIT = 'sbc_kasir_audit_v1';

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

export default function CashierAdminPortal({
  portalMode = 'kasir',
}: {
  portalMode?: 'kasir' | 'admin';
}) {
  const isAdminPortal = portalMode === 'admin';
  const authStorageKey = isAdminPortal ? 'sbc_admin_blu_auth_v1' : STORAGE_KEY_KASIR_AUTH;
  const defaultTab = isAdminPortal ? 'laporan' : 'loket';

  const [currentUser, setCurrentUser] = useState<CashierSession | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [fieldsUnlocked, setFieldsUnlocked] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'loket' | 'walkin' | 'laporan' | 'menu' | 'users' | 'kontrol' | 'ulasan' | 'qrmeja'
  >(defaultTab);
  const [paymentFilter, setPaymentFilter] = useState<'pending' | 'lunas' | 'dibatalkan' | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [cashTenderedMap, setCashTenderedMap] = useState<Record<string, string>>({});
  const [revenuePeriod, setRevenuePeriod] = useState<DatePeriodFilter>('all');
  const [revenueStartDate, setRevenueStartDate] = useState<string>('');
  const [revenueEndDate, setRevenueEndDate] = useState<string>('');
  const [revenueTenantFilter, setRevenueTenantFilter] = useState<string>('all');
  const [auditPeriod, setAuditPeriod] = useState<DatePeriodFilter>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [copiedRecap, setCopiedRecap] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Audit & Thermal Receipt state
  const [auditMap, setAuditMap] = useState<Record<string, AuditEntry>>({});
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Admin Menu Management state
  const [adminMenuTenantFilter, setAdminMenuTenantFilter] = useState<string>('all');
  const [adminMenuSearch, setAdminMenuSearch] = useState<string>('');
  const [adminAddMenuOpen, setAdminAddMenuOpen] = useState<boolean>(false);
  const [adminNewMenuTenantId, setAdminNewMenuTenantId] = useState<string>('');
  const [adminNewMenuName, setAdminNewMenuName] = useState<string>('');
  const [adminNewMenuPrice, setAdminNewMenuPrice] = useState<string>('');
  const [adminNewMenuCategory, setAdminNewMenuCategory] = useState<'' | 'makanan' | 'minuman' | 'snack'>('');
  const [adminNewMenuDesc, setAdminNewMenuDesc] = useState<string>('');
  const [adminNewMenuImageUrl, setAdminNewMenuImageUrl] = useState<string>('');
  const [adminNewMenuError, setAdminNewMenuError] = useState<string>('');
  const [adminNewMenuFieldErrors, setAdminNewMenuFieldErrors] = useState<{
    tenantId?: string;
    image?: string;
    name?: string;
    price?: string;
    category?: string;
  }>({});
  const [confirmToggleAction, setConfirmToggleAction] = useState<
    | { kind: 'menu'; menu: MenuItem; nextSoldOut: boolean }
    | { kind: 'tenant'; tenant: Tenant; nextOpen: boolean }
    | null
  >(null);
  const [isSavingAdminNewMenu, setIsSavingAdminNewMenu] = useState<boolean>(false);

  const [adminEditMenuTarget, setAdminEditMenuTarget] = useState<MenuItem | null>(null);
  const [adminEditMenuName, setAdminEditMenuName] = useState<string>('');
  const [adminEditMenuPrice, setAdminEditMenuPrice] = useState<string>('');
  const [adminEditMenuCategory, setAdminEditMenuCategory] = useState<'makanan' | 'minuman' | 'snack'>('makanan');
  const [adminEditMenuDesc, setAdminEditMenuDesc] = useState<string>('');
  const [adminEditMenuImageUrl, setAdminEditMenuImageUrl] = useState<string>('');
  const [adminEditMenuError, setAdminEditMenuError] = useState<string>('');
  const [adminEditMenuFieldErrors, setAdminEditMenuFieldErrors] = useState<{
    name?: string;
    price?: string;
  }>({});
  const [isSavingAdminEditMenu, setIsSavingAdminEditMenu] = useState<boolean>(false);

  // Admin User Management state
  const [portalUsers, setPortalUsers] = useState<PortalUserRow[]>([]);
  const [usersLoading, setUsersLoading] = useState<boolean>(false);
  const [usersRpcError, setUsersRpcError] = useState<string>('');
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin_blu' | 'kasir' | 'stan'>('all');
  const [adminAddUserOpen, setAdminAddUserOpen] = useState<boolean>(false);
  const [newUserType, setNewUserType] = useState<'cashier' | 'tenant'>('cashier');
  const [newUserUsername, setNewUserUsername] = useState<string>('');
  const [newUserPassword, setNewUserPassword] = useState<string>('');
  const [newUserConfirmPassword, setNewUserConfirmPassword] = useState<string>('');
  const [newUserFullName, setNewUserFullName] = useState<string>('');
  const [newUserCashierRole, setNewUserCashierRole] = useState<'' | 'kasir' | 'admin_blu'>('');
  const [newUserCounter, setNewUserCounter] = useState<string>('');
  const [newUserTenantCategory, setNewUserTenantCategory] = useState<string>('');
  const [newUserTenantLocation, setNewUserTenantLocation] = useState<string>('');
  const [newUserTenantAvatar, setNewUserTenantAvatar] = useState<string>('🍽️');
  const [newUserQueuePrefix, setNewUserQueuePrefix] = useState<string>('');
  const [newUserError, setNewUserError] = useState<string>('');
  const [newUserFieldErrors, setNewUserFieldErrors] = useState<{
    fullName?: string;
    role?: string;
    username?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [isSavingNewUser, setIsSavingNewUser] = useState<boolean>(false);

  const [resetPwdTarget, setResetPwdTarget] = useState<PortalUserRow | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState<string>('');
  const [resetPwdConfirmValue, setResetPwdConfirmValue] = useState<string>('');
  const [resetPwdError, setResetPwdError] = useState<string>('');
  const [resetPwdFieldErrors, setResetPwdFieldErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});
  const [isSavingResetPwd, setIsSavingResetPwd] = useState<boolean>(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<PortalUserRow | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState<boolean>(false);

  // Walk-In POS state
  const [walkInTenantFilter, setWalkInTenantFilter] = useState<string>('all');
  const [walkInSearch, setWalkInSearch] = useState<string>('');
  const [walkInCart, setWalkInCart] = useState<CartItem[]>([]);
  const [walkInCustomerName, setWalkInCustomerName] = useState<string>('');
  const [walkInOrderType, setWalkInOrderType] = useState<'' | 'dine-in' | 'takeaway'>('');
  const [walkInTable, setWalkInTable] = useState<string>('');
  const [walkInMethod, setWalkInMethod] = useState<'' | 'tunai_kasir' | 'qris'>('');
  const [walkInCash, setWalkInCash] = useState<string>('');
  const [walkInError, setWalkInError] = useState<string>('');
  const [walkInFieldErrors, setWalkInFieldErrors] = useState<{
    cart?: string;
    customerName?: string;
    orderType?: string;
    table?: string;
    method?: string;
  }>({});

  const knownPendingCashRef = useRef<Set<string> | null>(null);

  const {
    orders,
    confirmOrderPayment,
    cancelOrder,
    createWalkInOrder,
    bluFeePercent,
    setBluFeePercent,
    toggleTenantOpen,
    isTenantOpen,
    isMenuAvailable,
    soldOutMenuIds,
    toggleMenuAvailability,
    addMenuItem,
    updateMenuDetails,
    tenants,
    menuItems,
    reviews,
    deleteReview,
    refreshCloudData,
    syncStatus,
    isOrdersReady,
  } = useCart();

  useEffect(() => {
    try {
      const saved = localStorage.getItem(authStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as CashierSession;
        if (
          parsed &&
          parsed.username &&
          (isAdminPortal ? parsed.role === 'admin_blu' : parsed.role === 'kasir')
        ) {
          setCurrentUser(parsed);
        }
      }
      const savedAudit = localStorage.getItem(STORAGE_KEY_KASIR_AUDIT);
      if (savedAudit) {
        setAuditMap(JSON.parse(savedAudit));
      }
    } catch {
      // Fallback
    }
  }, [authStorageKey, isAdminPortal]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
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

  const fetchPortalUsers = useCallback(async () => {
    if (!supabase) return;
    setUsersLoading(true);
    setUsersRpcError('');
    try {
      const { data, error } = await supabase.rpc('admin_list_portal_users');
      if (error) {
        setUsersRpcError(error.message);
        setPortalUsers([]);
      } else if (Array.isArray(data)) {
        setPortalUsers(data as PortalUserRow[]);
      }
    } catch (err) {
      setUsersRpcError(err instanceof Error ? err.message : 'Gagal memuat daftar akun.');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdminPortal && currentUser && activeTab === 'users') {
      fetchPortalUsers();
    }
  }, [isAdminPortal, currentUser, activeTab, fetchPortalUsers]);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(''), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const recordAuditEntry = useCallback(
    (
      ord: Pick<Order, 'id' | 'customerName' | 'paymentMethod' | 'totalAmount'>,
      cashReceived?: number
    ) => {
      if (!currentUser) return;
      const entry: AuditEntry = {
        orderId: ord.id,
        customerName: ord.customerName,
        verifiedBy: currentUser.fullName,
        verifiedRole: currentUser.roleLabel,
        verifiedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        paymentMethod: ord.paymentMethod,
        totalAmount: ord.totalAmount,
        cashReceived,
        changeAmount:
          typeof cashReceived === 'number' ? Math.max(0, cashReceived - ord.totalAmount) : undefined,
      };
      setAuditMap((prev) => {
        const next = { ...prev, [ord.id]: entry };
        try {
          localStorage.setItem(STORAGE_KEY_KASIR_AUDIT, JSON.stringify(next));
        } catch {
          // Fallback
        }
        return next;
      });
    },
    [currentUser]
  );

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

      if (isAdminPortal && data.user.role !== 'admin_blu') {
        setLoginError('Akun ini khusus Kasir Loket. Silakan masuk melalui portal /kasir.');
        return;
      }

      if (!isAdminPortal && data.user.role !== 'kasir') {
        setLoginError('Akun Admin BLU hanya dapat masuk melalui portal /admin.');
        return;
      }

      unlockKasirAudio();
      setCurrentUser(data.user);
      setActiveTab(defaultTab);
      try {
        localStorage.setItem(authStorageKey, JSON.stringify(data.user));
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
    setFieldsUnlocked(false);
    setActiveTab(defaultTab);
    knownPendingCashRef.current = null;
    try {
      localStorage.removeItem(authStorageKey);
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

  useEffect(() => {
    if (!currentUser || !isOrdersReady || isAdminPortal) return;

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
      if (!isAdminPortal && soundEnabled) playKasirChime('new_cash');
      showToast(
        `Tagihan baru masuk: ${newlyArrived[0].customerName} (${newlyArrived[0].id})`
      );
    }

    knownPendingCashRef.current = currentIds;
    try {
      const merged = Array.from(new Set([...persisted, ...currentIds])).slice(-150);
      localStorage.setItem(STORAGE_KEY_KASIR_ANNOUNCED, JSON.stringify(merged));
    } catch {
      // Fallback
    }
  }, [pendingCashOrders, currentUser, isOrdersReady, isAdminPortal, soundEnabled, showToast]);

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

  const revenueDateOrders = useMemo(
    () =>
      orders.filter((o) =>
        matchesPeriodFilter(o.createdAtTimestamp, revenuePeriod, revenueStartDate, revenueEndDate)
      ),
    [orders, revenuePeriod, revenueStartDate, revenueEndDate]
  );

  const revenueDatePaidOrders = useMemo(
    () =>
      paidOrders.filter((o) =>
        matchesPeriodFilter(o.createdAtTimestamp, revenuePeriod, revenueStartDate, revenueEndDate)
      ),
    [paidOrders, revenuePeriod, revenueStartDate, revenueEndDate]
  );

  const revenuePaidOrders = useMemo(
    () =>
      revenueTenantFilter === 'all'
        ? revenueDatePaidOrders
        : revenueDatePaidOrders.filter((o) =>
            o.tenantOrders.some((to) => to.tenantId === revenueTenantFilter)
          ),
    [revenueDatePaidOrders, revenueTenantFilter]
  );

  const auditFilteredPaidOrders = useMemo(
    () =>
      paidOrders.filter((o) =>
        matchesPeriodFilter(o.verifiedAtTimestamp ?? o.createdAtTimestamp, auditPeriod)
      ),
    [paidOrders, auditPeriod]
  );

  const qrisPaidAmount = useMemo(
    () =>
      revenuePaidOrders
        .filter((o) => o.paymentMethod === 'qris')
        .reduce((acc, o) => acc + getOrderAmountForTenant(o, revenueTenantFilter), 0),
    [revenuePaidOrders, revenueTenantFilter]
  );

  const cashPaidAmount = useMemo(
    () =>
      revenuePaidOrders
        .filter((o) => o.paymentMethod === 'tunai_kasir')
        .reduce((acc, o) => acc + getOrderAmountForTenant(o, revenueTenantFilter), 0),
    [revenuePaidOrders, revenueTenantFilter]
  );

  const totalPaidAmount = qrisPaidAmount + cashPaidAmount;
  const totalBluShare = Math.round((totalPaidAmount * bluFeePercent) / 100);
  const totalTenantNet = totalPaidAmount - totalBluShare;

  const tenantBreakdown = useMemo(() => {
    const scopedTenants =
      revenueTenantFilter === 'all'
        ? tenants
        : tenants.filter((t) => t.id === revenueTenantFilter);

    return scopedTenants.map((tenant) => {
      let txCount = 0;
      let qrisTotal = 0;
      let cashPaidTotal = 0;
      let cashPendingTotal = 0;

      revenueDateOrders.forEach((ord) => {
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
  }, [tenants, revenueDateOrders, revenueTenantFilter, bluFeePercent]);

  const adminFilteredMenus = useMemo(() => {
    const q = adminMenuSearch.trim().toLowerCase();
    return menuItems.filter((m) => {
      const matchTenant =
        adminMenuTenantFilter === 'all' || m.tenantId === adminMenuTenantFilter;
      const matchQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.tenantName.toLowerCase().includes(q);
      return matchTenant && matchQuery;
    });
  }, [menuItems, adminMenuTenantFilter, adminMenuSearch]);

  const walkInMenus = useMemo(() => {
    return menuItems.filter((m) => {
      const matchTenant = walkInTenantFilter === 'all' || m.tenantId === walkInTenantFilter;
      const matchSearch =
        !walkInSearch.trim() ||
        m.name.toLowerCase().includes(walkInSearch.toLowerCase()) ||
        m.tenantName.toLowerCase().includes(walkInSearch.toLowerCase());
      return matchTenant && matchSearch;
    });
  }, [menuItems, walkInTenantFilter, walkInSearch]);

  const walkInTotal = useMemo(
    () => walkInCart.reduce((acc, ci) => acc + ci.menuItem.price * ci.quantity, 0),
    [walkInCart]
  );

  const walkInCashNumeric = Number(walkInCash.replace(/\D/g, '')) || 0;
  const walkInChange = walkInCashNumeric - walkInTotal;
  const isWalkInUnderpaid =
    walkInMethod === 'tunai_kasir' && walkInCash !== '' && walkInChange < 0;

  const auditHistoryList = useMemo(() => {
    return Object.values(auditMap).reverse();
  }, [auditMap]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleConfirmCashPayment = (ord: Order, cashReceived?: number) => {
    confirmOrderPayment(ord.id, {
      verifiedBy: currentUser?.fullName,
      verifiedRole: currentUser?.roleLabel,
    });
    recordAuditEntry(ord, cashReceived);
    if (!isAdminPortal && soundEnabled) playKasirChime('verified');
    showToast(`Pembayaran ${ord.id} (${ord.customerName}) LUNAS. Tiket dapur otomatis terbuka!`);
  };

  const handleAddWalkInItem = (menuItem: MenuItem) => {
    if (!isMenuAvailable(menuItem.id, menuItem.tenantId)) return;
    setWalkInFieldErrors((prev) => ({ ...prev, cart: undefined }));
    setWalkInCart((prev) => {
      const idx = prev.findIndex((ci) => ci.menuItem.id === menuItem.id);
      if (idx > -1) {
        return prev.map((ci, i) =>
          i === idx ? { ...ci, quantity: ci.quantity + 1 } : ci
        );
      }
      return [...prev, { menuItem, quantity: 1 }];
    });
  };

  const handleUpdateWalkInQty = (menuId: string, delta: number) => {
    setWalkInCart((prev) =>
      prev
        .map((ci) => {
          if (ci.menuItem.id !== menuId) return ci;
          const nextQty = ci.quantity + delta;
          return nextQty > 0 ? { ...ci, quantity: nextQty } : null;
        })
        .filter((ci): ci is CartItem => ci !== null)
    );
  };

  const handleSubmitWalkIn = () => {
    setWalkInError('');
    const fieldErrs: {
      cart?: string;
      customerName?: string;
      orderType?: string;
      table?: string;
      method?: string;
    } = {};

    if (walkInCart.length === 0) fieldErrs.cart = 'Pilih minimal 1 menu terlebih dahulu.';
    if (!walkInCustomerName.trim()) fieldErrs.customerName = 'Nama pemesan wajib diisi.';
    if (!walkInOrderType) fieldErrs.orderType = 'Pilih jenis layanan.';
    if (walkInOrderType === 'dine-in' && !walkInTable) fieldErrs.table = 'Pilih nomor meja.';
    if (!walkInMethod) fieldErrs.method = 'Pilih metode pembayaran.';

    if (
      Object.keys(fieldErrs).length > 0 ||
      !walkInOrderType ||
      !walkInMethod
    ) {
      setWalkInFieldErrors(fieldErrs);
      setWalkInError('Mohon lengkapi seluruh kolom wajib yang ditandai merah.');
      return;
    }
    if (isWalkInUnderpaid) {
      setWalkInFieldErrors({});
      setWalkInError('Uang tunai diterima kurang dari total tagihan.');
      return;
    }
    setWalkInFieldErrors({});

    const created = createWalkInOrder({
      customerName: walkInCustomerName.trim(),
      tableNumber: walkInOrderType === 'dine-in' ? walkInTable : 'Takeaway',
      orderType: walkInOrderType,
      paymentMethod: walkInMethod,
      items: walkInCart,
      verifiedBy: currentUser?.fullName,
      verifiedRole: currentUser?.roleLabel,
    });

    recordAuditEntry(
      created,
      walkInMethod === 'tunai_kasir'
        ? walkInCash !== ''
          ? walkInCashNumeric
          : created.totalAmount
        : undefined
    );

    if (soundEnabled) playKasirChime('verified');
    setWalkInCart([]);
    setWalkInCustomerName('');
    setWalkInOrderType('');
    setWalkInTable('');
    setWalkInMethod('');
    setWalkInCash('');
    setWalkInFieldErrors({});
    setReceiptOrder(created);
    showToast(`Pesanan Walk-In ${created.id} dibuat & diteruskan ke dapur stan!`);
  };

  const revenuePeriodLabel = getPeriodLabel(revenuePeriod, revenueStartDate, revenueEndDate);

  const handleCopyBluSummary = () => {
    const activeTenantName =
      revenueTenantFilter === 'all'
        ? 'Semua Kantin SBC'
        : tenants.find((t) => t.id === revenueTenantFilter)?.name || revenueTenantFilter;
    const lines = [
      `LAPORAN KEUANGAN SENTRAL BLU - SBC FOOD UIN RADEN FATAH`,
      `Periode: ${revenuePeriodLabel}`,
      `Filter Kantin: ${activeTenantName}`,
      `Petugas: ${currentUser?.fullName || 'Admin BLU'}`,
      `Total Transaksi Lunas: ${revenuePaidOrders.length} transaksi`,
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
    link.download = `laporan-blu-sbc-food-${revenuePeriod}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!currentUser) {
    return (
      <div className="min-h-dvh bg-slate-100 flex flex-col justify-center items-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-xl border border-slate-300 p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-blue-950 rounded-xl flex items-center justify-center text-white mx-auto mb-3 shadow-md">
              {isAdminPortal ? (
                <ShieldCheck className="w-7 h-7 text-amber-300" />
              ) : (
                <Wallet className="w-7 h-7 text-blue-100" />
              )}
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-blue-50 text-blue-900 text-xs font-bold mb-2 border border-blue-200">
              <GraduationCap className="w-3.5 h-3.5 text-blue-700" />
              <span>
                {isAdminPortal ? 'ADMIN KEUANGAN BLU UIN RF' : 'LOKET KASIR SENTRAL UIN RF'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-blue-950">
              {isAdminPortal ? 'Login Portal Admin BLU' : 'Login Loket Kasir Sentral'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {isAdminPortal
                ? 'Pusat kendali keuangan, persentase bagi hasil BLU, katalog menu, akun pengguna, & status stan.'
                : 'Otoritas khusus petugas kasir untuk verifikasi pembayaran tunai & pesanan langsung di loket.'}
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-400 rounded-lg text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form
            id="kasir-login-form"
            onSubmit={handleLogin}
            noValidate
            autoComplete="off"
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="kasir-username"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                {isAdminPortal ? 'Username Admin BLU' : 'Username Kasir Loket'}
              </label>
              <div className="relative">
                <User
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    usernameError ? 'text-red-500' : 'text-slate-400'
                  }`}
                />
                <input
                  id="kasir-username"
                  name="kasir_username_field"
                  type="text"
                  autoComplete="off"
                  data-lpignore="true"
                  readOnly={!fieldsUnlocked}
                  onFocus={() => setFieldsUnlocked(true)}
                  onPointerDown={() => setFieldsUnlocked(true)}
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
              <label
                htmlFor="kasir-password"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${
                    passwordError ? 'text-red-500' : 'text-slate-400'
                  }`}
                />
                <input
                  id="kasir-password"
                  name="kasir_password_field"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  data-lpignore="true"
                  readOnly={!fieldsUnlocked}
                  onFocus={() => setFieldsUnlocked(true)}
                  onPointerDown={() => setFieldsUnlocked(true)}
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
                  <span>
                    {isAdminPortal
                      ? 'Masuk ke Dashboard Admin BLU'
                      : 'Masuk ke Loket Kasir Sentral'}
                  </span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-200 text-center space-y-2">
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isAdminPortal
                ? 'Khusus Pengelola Keuangan BLU UIN Raden Fatah Palembang untuk pemantauan omzet, bagi hasil, dan operasional stan.'
                : 'Hanya kasir resmi Sentra SBC Food & Admin Keuangan BLU UIN Raden Fatah yang berwenang mengesahkan transaksi tunai.'}
            </p>
            <div className="flex items-center justify-center gap-3 text-[11px] font-bold">
              <Link href="/" className="text-slate-500 hover:text-blue-900">
                ← Halaman Menu
              </Link>
              <span className="text-slate-300">•</span>
              {isAdminPortal ? (
                <Link href="/kasir" className="text-blue-800 hover:underline">
                  Portal Kasir Loket (/kasir)
                </Link>
              ) : (
                <Link href="/admin" className="text-blue-800 hover:underline">
                  Portal Admin BLU (/admin)
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isAdminBlu = currentUser.role === 'admin_blu';

  return (
    <div className="min-h-dvh bg-slate-100 flex flex-col pb-20 print:min-h-0 print:pb-0 print:bg-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-blue-950 text-white border-b border-blue-900 shadow-sm print:hidden">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center border border-blue-800 shrink-0">
              {isAdminPortal ? (
                <ShieldCheck className="w-5 h-5 text-amber-300" />
              ) : (
                <Wallet className="w-5 h-5 text-blue-200" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="text-sm sm:text-lg font-black tracking-tight text-white whitespace-nowrap">
                  {isAdminPortal ? 'Admin BLU SBC' : 'Kasir Sentral SBC'}
                </h1>
                <span
                  className={`text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded border whitespace-nowrap shrink-0 ${
                    isAdminBlu
                      ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                      : 'bg-blue-800 text-blue-200 border-blue-700'
                  }`}
                >
                  {isAdminPortal ? 'PORTAL ADMIN' : isAdminBlu ? 'ADMIN BLU' : 'LOKET KASIR'}
                </span>
              </div>
              <p className="text-[11px] text-blue-200 truncate">
                {currentUser.fullName} ({currentUser.counter})
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 border-t border-blue-900/80 sm:pt-0 sm:border-t-0 shrink-0">
            {!isAdminPortal && (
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
            )}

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

      <main
        className={`max-w-6xl mx-auto w-full px-3 sm:px-4 py-3 sm:py-4 space-y-4 ${
          receiptOrder ? 'print:hidden' : ''
        }`}
      >
        {toastMessage && (
          <div className="bg-blue-900 text-white px-4 py-2.5 rounded-lg shadow-md border border-blue-700 flex items-center justify-between gap-2 text-xs font-bold print:hidden">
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
        <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-lg p-4 sm:p-5 border border-blue-900 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-blue-800/80 text-blue-200 text-xs font-bold border border-blue-700">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                <span>{currentUser.roleLabel}</span>
              </div>
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white">
              {isAdminBlu
                ? 'Pusat Kendali Keuangan & Operasional BLU'
                : 'Loket Pembayaran Tunai & POS Walk-In'}
            </h2>
            <p className="text-xs text-blue-200 mt-0.5">
              {isAdminBlu
                ? 'Kelola omzet & bagi hasil BLU, katalog menu seluruh stan, akun pengguna, dan operasional stan.'
                : 'Verifikasi pembayaran tunai mahasiswa, layani pemesanan langsung di loket, dan cetak struk resmi.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 sm:gap-3">
            {isAdminPortal ? (
              <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3 sm:px-4 py-2.5 text-center">
                <span className="text-[10px] text-amber-200 block font-bold uppercase tracking-wider">
                  Stan &amp; Katalog
                </span>
                <span className="text-lg sm:text-xl font-black text-amber-300">
                  {tenants.filter((t) => isTenantOpen(t.id)).length}/{tenants.length} Stan • {menuItems.length} Menu
                </span>
              </div>
            ) : (
              <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3 sm:px-4 py-2.5 text-center">
                <span className="text-[10px] text-amber-200 block font-bold uppercase tracking-wider">
                  Menunggu Bayar
                </span>
                <span className="text-lg sm:text-xl font-black text-amber-300">
                  {pendingCashOrders.length} Pesanan
                </span>
              </div>
            )}

            <div className="bg-white/10 backdrop-blur-xs border border-white/10 rounded-lg px-3 sm:px-4 py-2.5 text-center">
              <span className="text-[10px] text-blue-200 block font-bold uppercase tracking-wider">
                {isAdminBlu ? 'Omzet Lunas Sentra' : 'Tunai Diterima Loket'}
              </span>
              <span className="text-lg sm:text-xl font-black text-emerald-300">
                {formatRupiah(isAdminBlu ? totalPaidAmount : cashPaidAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Role-Aware Navigation Tabs */}
        {isAdminPortal ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 bg-white p-1.5 rounded-lg border border-slate-300 shadow-xs print:hidden">
            <button
              type="button"
              onClick={() => setActiveTab('laporan')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'laporan'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span className="truncate">Omzet &amp; BLU</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'menu'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Utensils className="w-4 h-4 shrink-0" />
              <span className="truncate">Kelola Menu</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === 'menu' ? 'bg-amber-400 text-blue-950' : 'bg-blue-100 text-blue-900'
                }`}
              >
                {menuItems.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'users'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate">Kelola User</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('kontrol')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'kontrol'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="truncate">Stan &amp; Audit</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ulasan')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'ulasan'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span className="truncate">Ulasan</span>
              {reviews.length > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    activeTab === 'ulasan' ? 'bg-amber-400 text-blue-950' : 'bg-blue-100 text-blue-900'
                  }`}
                >
                  {reviews.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('qrmeja')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'qrmeja'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="truncate">QR Meja</span>
            </button>
          </div>
        ) : (
          <div
            className={`grid gap-2 bg-white p-1.5 rounded-lg border border-slate-300 shadow-xs ${
              isAdminBlu ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveTab('loket')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'loket'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Banknote className="w-4 h-4 shrink-0" />
              <span className="truncate">Loket Bayar</span>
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
              onClick={() => setActiveTab('walkin')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'walkin'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="truncate">Input Walk-In</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('laporan')}
              className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'laporan'
                  ? 'bg-blue-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isAdminBlu ? 'Omzet & BLU' : 'Setoran Shift'}
              </span>
            </button>

            {isAdminBlu && (
              <button
                type="button"
                onClick={() => setActiveTab('kontrol')}
                className={`py-2 px-2 sm:px-3 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeTab === 'kontrol'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span className="truncate">Stan & Audit</span>
              </button>
            )}
          </div>
        )}

        {/* TAB 1: LOKET PEMBAYARAN TUNAI */}
        {activeTab === 'loket' && (
          <div className="space-y-4">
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
                    ? 'Tidak Ada Tagihan Menunggu'
                    : 'Belum Ada Transaksi'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {paymentFilter === 'pending'
                    ? 'Semua pesanan tunai sudah lunas atau belum ada mahasiswa yang menunggu pembayaran.'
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
                  const auditInfo = auditMap[ord.id];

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
                                  {ord.tableNumber === 'Takeaway'
                                    ? 'Bungkus'
                                    : `Meja ${ord.tableNumber}`}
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
                                            [ord.id]: formatThousandsInput(String(preset.val)),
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
                                  <div className="flex-1">
                                    <RupiahPriceInput
                                      placeholder="Nominal tunai..."
                                      value={cashStr}
                                      onChange={(formatted) =>
                                        setCashTenderedMap((prev) => ({
                                          ...prev,
                                          [ord.id]: formatted,
                                        }))
                                      }
                                    />
                                  </div>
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
                                onClick={() =>
                                  handleConfirmCashPayment(
                                    ord,
                                    ord.paymentMethod === 'tunai_kasir'
                                      ? cashStr !== ''
                                        ? cashNumeric
                                        : ord.totalAmount
                                      : undefined
                                  )
                                }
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
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg">
                              <span className="truncate">
                                {auditInfo
                                  ? `Diverifikasi: ${auditInfo.verifiedBy} • ${auditInfo.verifiedAt} WIB`
                                  : ord.paymentMethod === 'qris'
                                    ? 'Terbayar QRIS Sentral BLU'
                                    : 'Pembayaran tunai terverifikasi'}
                              </span>
                              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                            </div>
                            <button
                              type="button"
                              onClick={() => setReceiptOrder(ord)}
                              className="w-full py-2 bg-white hover:bg-blue-50 text-blue-950 border border-blue-300 font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 text-blue-900" />
                              <span>Cetak Struk Resmi Lunas</span>
                            </button>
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

        {/* TAB 2: INPUT PESANAN WALK-IN / OFFLINE POS */}
        {activeTab === 'walkin' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
            {/* Left: Menu Picker */}
            <div className="lg:col-span-2 bg-white rounded-lg border border-slate-300 shadow-xs p-4 space-y-3.5">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Input Pemesanan Langsung di Loket (Walk-In POS)
                </h3>
                <p className="text-xs text-slate-500">
                  Untuk tamu kampus, dosen, atau mahasiswa yang memesan langsung lewat petugas kasir.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none flex-1">
                  <button
                    type="button"
                    onClick={() => setWalkInTenantFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 cursor-pointer ${
                      walkInTenantFilter === 'all'
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Semua Stan
                  </button>
                  {tenants.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWalkInTenantFilter(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 cursor-pointer ${
                        walkInTenantFilter === t.id
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      {t.avatar} {t.name}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={walkInSearch}
                    onChange={(e) => setWalkInSearch(e.target.value)}
                    placeholder="Cari menu..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900 text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {walkInMenus.map((m) => {
                  const open = isTenantOpen(m.tenantId);
                  const available = isMenuAvailable(m.id, m.tenantId);
                  const inCart = walkInCart.find((ci) => ci.menuItem.id === m.id);

                  return (
                    <div
                      key={m.id}
                      className={`border rounded-lg p-3 flex items-center justify-between gap-2.5 ${
                        available ? 'border-slate-200 bg-slate-50' : 'border-rose-200 bg-rose-50/40 opacity-70'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-blue-900 block">
                          {m.tenantName}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 truncate">{m.name}</h4>
                        <span className="text-xs font-black text-blue-950">
                          {formatRupiah(m.price)}
                        </span>
                      </div>

                      {!available ? (
                        <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-2 py-1 rounded border border-rose-200 shrink-0">
                          {!open ? 'Stan Tutup' : 'Habis'}
                        </span>
                      ) : !inCart ? (
                        <button
                          type="button"
                          onClick={() => handleAddWalkInItem(m)}
                          className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-md flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Pilih</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 bg-white border border-blue-300 rounded-md px-1.5 py-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateWalkInQty(m.id, -1)}
                            className="p-1 text-blue-900 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-black text-blue-950 px-1.5">
                            {inCart.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateWalkInQty(m.id, 1)}
                            className="p-1 text-blue-900 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Walk-In Checkout Form */}
            <div className="bg-white rounded-lg border border-slate-300 shadow-xs p-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <h3 className="text-sm font-extrabold text-blue-950">
                  Ringkasan Order Loket
                </h3>
                {walkInCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setWalkInCart([])}
                    className="text-[11px] font-bold text-rose-700 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Kosongkan</span>
                  </button>
                )}
              </div>

              {walkInError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-700 text-xs font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{walkInError}</span>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Nama Pemesan <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={walkInCustomerName}
                  onChange={(e) => {
                    setWalkInCustomerName(e.target.value);
                    setWalkInFieldErrors((prev) => ({ ...prev, customerName: undefined }));
                    if (walkInError) setWalkInError('');
                  }}
                  placeholder="Contoh: Pak Budi / Tamu BLU"
                  className={`w-full px-3 py-2 text-xs font-bold border rounded-lg focus:outline-none focus:border-blue-900 text-slate-900 ${
                    walkInFieldErrors.customerName
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
                {walkInFieldErrors.customerName && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {walkInFieldErrors.customerName}
                  </p>
                )}
              </div>

              <div className={walkInOrderType === 'dine-in' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : ''}>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Layanan <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={walkInOrderType}
                    onChange={(e) => {
                      const next = e.target.value as '' | 'dine-in' | 'takeaway';
                      setWalkInOrderType(next);
                      if (next !== 'dine-in') setWalkInTable('');
                      setWalkInFieldErrors((prev) => ({
                        ...prev,
                        orderType: undefined,
                        table: undefined,
                      }));
                    }}
                    className={`w-full px-2.5 py-2 text-xs font-bold border rounded-lg ${
                      walkInFieldErrors.orderType
                        ? 'border-rose-500 bg-rose-50/40'
                        : 'bg-slate-50 border-slate-300'
                    } ${!walkInOrderType ? 'text-slate-500' : 'text-slate-900'}`}
                  >
                    <option value="">-- Pilih Layanan --</option>
                    <option value="dine-in">Makan di Meja</option>
                    <option value="takeaway">Bungkus</option>
                  </select>
                  {walkInFieldErrors.orderType && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">
                      {walkInFieldErrors.orderType}
                    </p>
                  )}
                </div>

                {walkInOrderType === 'dine-in' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Nomor Meja <span className="text-red-600">*</span>
                    </label>
                    <select
                      value={walkInTable}
                      onChange={(e) => {
                        setWalkInTable(e.target.value);
                        setWalkInFieldErrors((prev) => ({ ...prev, table: undefined }));
                      }}
                      className={`w-full px-2.5 py-2 text-xs font-bold border rounded-lg ${
                        walkInFieldErrors.table
                          ? 'border-rose-500 bg-rose-50/40'
                          : 'bg-slate-50 border-slate-300'
                      } ${!walkInTable ? 'text-slate-500' : 'text-slate-900'}`}
                    >
                      <option value="">-- Pilih Meja --</option>
                      {Array.from({ length: 20 }, (_, i) =>
                        String(i + 1).padStart(2, '0')
                      ).map((num) => (
                        <option key={num} value={num}>
                          Meja {num}
                        </option>
                      ))}
                    </select>
                    {walkInFieldErrors.table && (
                      <p className="mt-1 text-[11px] font-bold text-rose-600">
                        {walkInFieldErrors.table}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Cart Items */}
              <div
                className={`border-t border-b py-2.5 space-y-2 max-h-48 overflow-y-auto ${
                  walkInFieldErrors.cart ? 'border-rose-400 bg-rose-50/30 rounded-md px-2' : 'border-slate-200'
                }`}
              >
                {walkInCart.length === 0 ? (
                  <p
                    className={`text-xs text-center py-4 ${
                      walkInFieldErrors.cart ? 'text-rose-600 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {walkInFieldErrors.cart || 'Belum ada menu dipilih.'}
                  </p>
                ) : (
                  walkInCart.map((ci) => (
                    <div
                      key={ci.menuItem.id}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <span className="text-slate-800 font-semibold truncate">
                        {ci.quantity}x {ci.menuItem.name}
                      </span>
                      <span className="font-bold text-blue-950 shrink-0">
                        {formatRupiah(ci.menuItem.price * ci.quantity)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600">Total Tagihan</span>
                <span className="text-lg font-black text-blue-950">
                  {formatRupiah(walkInTotal)}
                </span>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Metode Pembayaran <span className="text-red-600">*</span>
                </label>
                <div
                  className={`grid grid-cols-2 gap-2 ${
                    walkInFieldErrors.method ? 'p-1.5 rounded-lg border border-rose-500 bg-rose-50/40' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setWalkInMethod('tunai_kasir');
                      setWalkInFieldErrors((prev) => ({ ...prev, method: undefined }));
                    }}
                    className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                      walkInMethod === 'tunai_kasir'
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Tunai Loket
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWalkInMethod('qris');
                      setWalkInFieldErrors((prev) => ({ ...prev, method: undefined }));
                    }}
                    className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                      walkInMethod === 'qris'
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    QRIS Loket
                  </button>
                </div>
                {walkInFieldErrors.method && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {walkInFieldErrors.method}
                  </p>
                )}
              </div>

              {walkInMethod === 'tunai_kasir' && walkInTotal > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-1.5">
                  <RupiahPriceInput
                    value={walkInCash}
                    onChange={setWalkInCash}
                    placeholder="Uang diterima (kosongkan jika pas)"
                  />
                  {walkInCash !== '' && (
                    <p
                      className={`text-[11px] font-bold ${
                        walkInChange >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {walkInChange >= 0
                        ? `Kembalian: ${formatRupiah(walkInChange)}`
                        : `Kurang ${formatRupiah(Math.abs(walkInChange))}`}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmitWalkIn}
                className="w-full py-3 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold text-xs rounded-lg shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Buat & Lunaskan + Cetak Struk</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: REKAP OMZET (Role-Aware: Shift Kasir vs Full BLU Admin) */}
        {activeTab === 'laporan' && (
          <div className="space-y-4">
            <div className="bg-white rounded-lg p-3.5 sm:p-4 border border-slate-300 shadow-xs space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <Calendar className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>Filter Tanggal &amp; Periode:</span>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <PeriodFilterBar
                    value={revenuePeriod}
                    onChange={(next) => {
                      setRevenuePeriod(next);
                      setRevenueStartDate('');
                      setRevenueEndDate('');
                    }}
                  />

                  <div className="flex items-center gap-1.5 flex-wrap bg-slate-50 border border-slate-300 rounded-md px-2 py-1.5 w-full sm:w-auto">
                    <span className="text-[11px] font-bold text-slate-600">Dari:</span>
                    <input
                      type="date"
                      value={revenueStartDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRevenueStartDate(val);
                        setRevenuePeriod(val || revenueEndDate ? 'custom' : 'all');
                      }}
                      className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer min-w-0 flex-1 sm:flex-none"
                    />
                    <span className="text-[11px] font-bold text-slate-400">s/d</span>
                    <input
                      type="date"
                      value={revenueEndDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRevenueEndDate(val);
                        setRevenuePeriod(revenueStartDate || val ? 'custom' : 'all');
                      }}
                      className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer min-w-0 flex-1 sm:flex-none"
                    />
                  </div>

                  {(revenuePeriod === 'custom' || revenueTenantFilter !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setRevenuePeriod('all');
                        setRevenueStartDate('');
                        setRevenueEndDate('');
                        setRevenueTenantFilter('all');
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              </div>

              {isAdminBlu && (
                <div className="pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-blue-900" />
                      Filter Kantin:
                    </span>
                    <button
                      type="button"
                      onClick={() => setRevenueTenantFilter('all')}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold border transition cursor-pointer ${
                        revenueTenantFilter === 'all'
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Semua Kantin
                    </button>
                    {tenants.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setRevenueTenantFilter(t.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold border transition cursor-pointer inline-flex items-center gap-1 ${
                          revenueTenantFilter === t.id
                            ? 'bg-blue-900 text-white border-blue-900'
                            : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <span>{t.avatar}</span>
                        <span>{t.name}</span>
                      </button>
                    ))}
                  </div>

                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                    {revenuePaidOrders.length} transaksi lunas ({revenuePeriodLabel})
                  </span>
                </div>
              )}
            </div>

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
                  Dari {revenuePaidOrders.length} transaksi ({revenuePeriodLabel})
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
                  Wajib disetor kasir ke bendahara BLU
                </span>
              </div>

              <div className="bg-blue-950 text-white rounded-lg p-4 border border-blue-900 shadow-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-blue-200 uppercase tracking-wider">
                    {isAdminBlu ? `Hak Pengelola BLU (${bluFeePercent}%)` : 'Menunggu Pembayaran'}
                  </span>
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                </div>
                <p className="text-xl font-black text-amber-300">
                  {formatRupiah(isAdminBlu ? totalBluShare : totalPendingAmount)}
                </p>
                <span className="text-[11px] text-blue-200">
                  {isAdminBlu
                    ? `Hak bersih tenant: ${formatRupiah(totalTenantNet)}`
                    : `${pendingCashOrders.length} transaksi belum lunas`}
                </span>
              </div>
            </div>

            {isAdminBlu ? (
              <>
                <AdminSalesAnalytics
                  tenants={tenants}
                  dateFilteredPaidOrders={revenueDatePaidOrders}
                  selectedTenantId={revenueTenantFilter}
                  onSelectTenantId={setRevenueTenantFilter}
                  period={revenuePeriod}
                  startDate={revenueStartDate}
                  endDate={revenueEndDate}
                  periodLabel={revenuePeriodLabel}
                  formatRupiah={formatRupiah}
                />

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

                <div className="bg-white rounded-lg border border-slate-300 shadow-xs overflow-hidden">
                  <div className="p-4 border-b border-slate-200">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Rekap Pendapatan & Penyelesaian Bagi Hasil Per Stan
                    </h3>
                    <p className="text-xs text-slate-500">
                      Khusus otoritas Admin Keuangan BLU UIN Raden Fatah Palembang.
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
              </>
            ) : (
              <div className="bg-white rounded-lg p-5 border border-slate-300 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Ringkasan Setoran Shift Kasir Loket
                    </h3>
                    <p className="text-xs text-slate-500">
                      Pengaturan persentase bagi hasil BLU & laporan penuh stan hanya tersedia untuk akun <strong>Admin BLU</strong>.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold bg-blue-50 text-blue-900 px-2.5 py-1 rounded border border-blue-200 shrink-0">
                    Mode Kasir Loket
                  </span>
                </div>

                {auditHistoryList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Belum ada transaksi yang diverifikasi pada sesi ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {auditHistoryList.slice(0, 10).map((entry) => (
                      <div
                        key={entry.orderId}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-blue-950">{entry.orderId}</span>
                          <span className="text-slate-600 ml-2 font-semibold">{entry.customerName}</span>
                          <span className="text-[11px] text-slate-500 block">
                            {entry.verifiedBy} • {entry.verifiedAt} WIB
                          </span>
                        </div>
                        <span className="font-black text-emerald-700 shrink-0">
                          {formatRupiah(entry.totalAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB ADMIN: KELOLA MENU SEMUA STAN */}
        {activeTab === 'menu' && isAdminBlu && (
          <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Manajemen Katalog &amp; Harga Menu Sentra SBC
                </h3>
                <p className="text-xs text-slate-500">
                  Admin BLU dapat menambah menu baru untuk stan mana saja, mengubah harga, atau menandai stok habis secara real-time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdminNewMenuTenantId('');
                  setAdminNewMenuName('');
                  setAdminNewMenuPrice('');
                  setAdminNewMenuCategory('');
                  setAdminNewMenuDesc('');
                  setAdminNewMenuImageUrl('');
                  setAdminNewMenuError('');
                  setAdminNewMenuFieldErrors({});
                  setAdminAddMenuOpen(true);
                }}
                className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Menu Baru</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminMenuSearch}
                  onChange={(e) => setAdminMenuSearch(e.target.value)}
                  placeholder="Cari nama menu atau nama stan..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdminMenuTenantFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    adminMenuTenantFilter === 'all'
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Semua Stan ({menuItems.length})
                </button>
                {tenants.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAdminMenuTenantFilter(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      adminMenuTenantFilter === t.id
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {t.avatar} {t.name}
                  </button>
                ))}
              </div>
            </div>

            {adminFilteredMenus.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-300 rounded-lg bg-slate-50">
                <p className="text-xs font-bold text-slate-600">
                  Belum ada menu yang cocok dengan pencarian.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {adminFilteredMenus.map((m) => {
                  const isSoldOut = soldOutMenuIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className={`border p-3 rounded-lg flex items-center justify-between gap-3 ${
                        isSoldOut
                          ? 'border-rose-200 bg-rose-50/60'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={m.imageUrl}
                          alt={m.name}
                          className={`w-14 h-14 rounded-lg object-cover border border-slate-300 bg-white shrink-0 ${
                            isSoldOut ? 'grayscale opacity-70' : ''
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 block truncate">
                            {m.tenantName} • {m.category}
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
                            setAdminEditMenuTarget(m);
                            setAdminEditMenuName(m.name);
                            setAdminEditMenuPrice(formatThousandsInput(String(m.price)));
                            setAdminEditMenuCategory(m.category);
                            setAdminEditMenuDesc(m.description);
                            setAdminEditMenuImageUrl(m.imageUrl);
                            setAdminEditMenuError('');
                          }}
                          className="p-2 rounded-lg text-xs font-bold border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Edit menu & harga"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setConfirmToggleAction({
                              kind: 'menu',
                              menu: m,
                              nextSoldOut: !isSoldOut,
                            })
                          }
                          className={`px-2.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer flex items-center gap-1 ${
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
        )}

        {/* TAB ADMIN: USER MANAGEMENT (STAN, KASIR & ADMIN BLU) */}
        {activeTab === 'users' && isAdminBlu && (
          <div className="space-y-4">
            <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    User Management (Admin BLU, Kasir &amp; Pengelola Stan)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kelola seluruh akun pengguna portal: tambah akun petugas atau stan baru, reset password, dan kelola hak akses.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNewUserType('cashier');
                    setNewUserUsername('');
                    setNewUserPassword('');
                    setNewUserConfirmPassword('');
                    setNewUserFullName('');
                    setNewUserCashierRole('');
                    setNewUserCounter('');
                    setNewUserTenantCategory('');
                    setNewUserTenantLocation('');
                    setNewUserTenantAvatar('🍽️');
                    setNewUserQueuePrefix('');
                    setNewUserError('');
                    setNewUserFieldErrors({});
                    setAdminAddUserOpen(true);
                  }}
                  className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah User / Stan</span>
                </button>
              </div>

              {usersRpcError && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block">Sinkronisasi Database User Terbatas</strong>
                    <span>{usersRpcError}</span>
                  </div>
                </div>
              )}

              {/* Search & Role Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Cari nama, username, atau lokasi..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Semua' },
                      { id: 'admin_blu', label: 'Admin BLU' },
                      { id: 'kasir', label: 'Kasir Loket' },
                      { id: 'stan', label: 'Dapur Stan' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setUserRoleFilter(f.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        userRoleFilter === f.id
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {usersLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-900" />
                  <span>Memuat daftar akun...</span>
                </div>
              ) : (
                (() => {
                  const fallbackUsers: PortalUserRow[] = [
                    {
                      account_type: 'cashier',
                      username: 'kasir01',
                      display_name: 'Petugas Kasir Loket 1',
                      role: 'kasir',
                      location_label: 'Loket Sentral 01',
                      tenant_id: null,
                    },
                    {
                      account_type: 'cashier',
                      username: 'adminblu',
                      display_name: 'Pengelola Sentra BLU',
                      role: 'admin_blu',
                      location_label: 'Kantor Pengelola SBC',
                      tenant_id: null,
                    },
                    ...tenants.map((t) => ({
                      account_type: 'tenant' as const,
                      username:
                        t.id === 't-3d'
                          ? 'kantin3d'
                          : t.id === 't-pempek'
                            ? 'pempek'
                            : t.id === 't-jus'
                              ? 'jus'
                              : t.id === 't-kopi'
                                ? 'kopi'
                                : t.id,
                      display_name: t.name,
                      role: 'stan' as const,
                      location_label: t.location,
                      tenant_id: t.id,
                    })),
                  ];

                  const allUsers = portalUsers.length > 0 ? portalUsers : fallbackUsers;
                  const q = userSearchQuery.trim().toLowerCase();
                  const filteredUsers = allUsers.filter((u) => {
                    const matchRole = userRoleFilter === 'all' || u.role === userRoleFilter;
                    const matchQuery =
                      !q ||
                      u.username.toLowerCase().includes(q) ||
                      u.display_name.toLowerCase().includes(q) ||
                      u.location_label.toLowerCase().includes(q);
                    return matchRole && matchQuery;
                  });

                  return (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                              <th className="py-2.5 px-4 font-bold">Nama / Stan</th>
                              <th className="py-2.5 px-3 font-bold">Username</th>
                              <th className="py-2.5 px-3 font-bold">Peran</th>
                              <th className="py-2.5 px-3 font-bold">Lokasi / Pos</th>
                              <th className="py-2.5 px-4 font-bold text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {filteredUsers.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-slate-500 font-semibold">
                                  Tidak ada user yang cocok dengan filter saat ini.
                                </td>
                              </tr>
                            ) : (
                              filteredUsers.map((u) => (
                                <tr key={`${u.account_type}-${u.username}`} className="hover:bg-slate-50/70">
                                  <td className="py-3 px-4 font-bold text-slate-900">
                                    {u.display_name}
                                    {u.username === currentUser.username && (
                                      <span className="ml-2 text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                        Anda
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-3 font-mono font-bold text-blue-950">
                                    {u.username}
                                  </td>
                                  <td className="py-3 px-3">
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                        u.role === 'admin_blu'
                                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                          : u.role === 'kasir'
                                            ? 'bg-blue-50 text-blue-900 border border-blue-200'
                                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                      }`}
                                    >
                                      {u.role === 'admin_blu'
                                        ? 'ADMIN BLU'
                                        : u.role === 'kasir'
                                          ? 'KASIR'
                                          : 'DAPUR STAN'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3 text-slate-600">{u.location_label}</td>
                                  <td className="py-3 px-4 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setResetPwdTarget(u);
                                          setResetPwdValue('');
                                          setResetPwdConfirmValue('');
                                          setResetPwdError('');
                                          setResetPwdFieldErrors({});
                                        }}
                                        className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-blue-50 text-blue-900 font-bold text-[11px] cursor-pointer"
                                      >
                                        Reset Password
                                      </button>
                                      {u.account_type === 'cashier' &&
                                        u.username !== currentUser.username && (
                                          <button
                                            type="button"
                                            onClick={() => setDeleteUserTarget(u)}
                                            className="p-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                                            title="Hapus akun petugas"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        )}

        {/* TAB 4 (ADMIN BLU ONLY): KONTROL STAN & JEJAK AUDIT */}
        {activeTab === 'kontrol' && isAdminBlu && (
          <div className="space-y-4">
            <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-3">
              <div className="border-b border-slate-200 pb-2.5">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Kontrol Operasional Stan Sentra SBC (Admin BLU)
                </h3>
                <p className="text-xs text-slate-500">
                  Buka atau tutup akses pemesanan stan secara terpusat (otomatis tersinkron ke mahasiswa & dapur).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {tenants.map((t) => {
                  const open = isTenantOpen(t.id);
                  return (
                    <div
                      key={t.id}
                      className="border border-slate-200 rounded-lg p-3.5 bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl">{t.avatar}</span>
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {t.name}
                          </h4>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {t.location}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setConfirmToggleAction({
                            kind: 'tenant',
                            tenant: t,
                            nextOpen: !open,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer shrink-0 ${
                          open
                            ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300'
                            : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700'
                        }`}
                      >
                        {open ? 'Status: Buka' : 'Status: Tutup'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 sm:p-5 border border-slate-300 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex items-start gap-2">
                  <History className="w-4 h-4 text-blue-900 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Riwayat Transaksi Lunas &amp; Audit BLU
                    </h3>
                    <p className="text-xs text-slate-500">
                      Seluruh transaksi berstatus LUNAS langsung dari database Supabase (lintas perangkat kasir &amp; QRIS).
                    </p>
                  </div>
                </div>
                <PeriodFilterBar value={auditPeriod} onChange={setAuditPeriod} />
              </div>

              {auditFilteredPaidOrders.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Belum ada transaksi lunas pada periode {getPeriodLabel(auditPeriod)}.
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] uppercase">
                          <th className="py-2.5 px-3 font-bold">Kode Order</th>
                          <th className="py-2.5 px-3 font-bold">Pemesan</th>
                          <th className="py-2.5 px-3 font-bold">Metode</th>
                          <th className="py-2.5 px-3 font-bold">Petugas Verifikator</th>
                          <th className="py-2.5 px-3 font-bold">Waktu</th>
                          <th className="py-2.5 px-3 font-bold text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {auditFilteredPaidOrders.slice(0, 100).map((ord) => {
                          const audit = auditMap[ord.id];
                          const verifierName =
                            ord.verifiedBy ||
                            audit?.verifiedBy ||
                            (ord.paymentMethod === 'qris' ? 'Otomatis Sistem QRIS' : 'Kasir Loket SBC');
                          const verifierRole =
                            ord.verifiedRole ||
                            audit?.verifiedRole ||
                            (ord.paymentMethod === 'qris' ? 'QRIS Sentral' : '');

                          return (
                            <tr key={ord.id}>
                              <td className="py-2.5 px-3 font-mono font-bold text-blue-950">
                                {ord.id}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-800">
                                {ord.customerName}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    ord.paymentMethod === 'qris'
                                      ? 'bg-blue-50 text-blue-900 border border-blue-200'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                                >
                                  {ord.paymentMethod === 'qris' ? 'QRIS' : 'TUNAI'}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">
                                {verifierName}{' '}
                                {verifierRole && (
                                  <span className="text-[10px] text-slate-500">
                                    ({verifierRole})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {formatAuditDateTime(
                                  ord.verifiedAtTimestamp ?? ord.createdAtTimestamp,
                                  audit?.verifiedAt ? `${audit.verifiedAt} WIB` : ord.createdAt
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-black text-emerald-700">
                                {formatRupiah(ord.totalAmount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[11px] text-slate-500 text-right">
                    Menampilkan {Math.min(auditFilteredPaidOrders.length, 100)} dari{' '}
                    {auditFilteredPaidOrders.length} transaksi lunas ({getPeriodLabel(auditPeriod)}).
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {isAdminPortal && activeTab === 'ulasan' && (
          <AdminReviewModerationSection
            tenants={tenants}
            menuItems={menuItems}
            reviews={reviews}
            onDeleteReview={deleteReview}
            showToast={showToast}
          />
        )}

        {isAdminPortal && activeTab === 'qrmeja' && (
          <AdminQrTableSection showToast={showToast} />
        )}
      </main>

      {/* Admin Modals: Tambah Menu, Edit Menu, Tambah User */}
      {adminAddMenuOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Tambah Menu Baru (Admin BLU)</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdminAddMenuOpen(false)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminNewMenuError('');
                const targetTenant = tenants.find((t) => t.id === adminNewMenuTenantId);
                const cleanName = adminNewMenuName.trim();
                const parsedPrice = Number(adminNewMenuPrice.replace(/\D/g, ''));
                const fieldErrs: {
                  tenantId?: string;
                  image?: string;
                  name?: string;
                  price?: string;
                  category?: string;
                } = {};
                if (!targetTenant) fieldErrs.tenantId = 'Pilih stan / kantin tujuan.';
                if (!adminNewMenuImageUrl.trim()) fieldErrs.image = 'Foto menu wajib diunggah.';
                if (!cleanName) fieldErrs.name = 'Nama menu wajib diisi.';
                if (!parsedPrice || parsedPrice < 500) fieldErrs.price = 'Harga wajib diisi (min. Rp 500).';
                if (!adminNewMenuCategory) fieldErrs.category = 'Pilih kategori menu.';

                if (Object.keys(fieldErrs).length > 0 || !targetTenant || !adminNewMenuCategory) {
                  setAdminNewMenuFieldErrors(fieldErrs);
                  setAdminNewMenuError('Mohon lengkapi seluruh kolom wajib yang ditandai merah.');
                  return;
                }
                setAdminNewMenuFieldErrors({});
                const finalImageUrl = adminNewMenuImageUrl.trim();

                setIsSavingAdminNewMenu(true);
                const res = await addMenuItem({
                  tenantId: targetTenant.id,
                  tenantName: targetTenant.name,
                  name: cleanName,
                  price: parsedPrice,
                  category: adminNewMenuCategory,
                  description: adminNewMenuDesc,
                  imageUrl: finalImageUrl,
                });
                setIsSavingAdminNewMenu(false);

                if (res.ok) {
                  showToast(
                    `Menu "${cleanName}" berhasil ditambahkan ke ${targetTenant.name}.`
                  );
                  setAdminAddMenuOpen(false);
                } else {
                  setAdminNewMenuError(
                    res.error || 'Gagal menyimpan menu baru ke server. Coba lagi.'
                  );
                }
              }}
              className="p-4 sm:p-5 space-y-3 overflow-y-auto"
            >
              {adminNewMenuError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {adminNewMenuError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Stan / Kantin Tujuan <span className="text-rose-600">*</span>
                </label>
                <select
                  value={adminNewMenuTenantId}
                  onChange={(e) => {
                    setAdminNewMenuTenantId(e.target.value);
                    setAdminNewMenuFieldErrors((prev) => ({ ...prev, tenantId: undefined }));
                  }}
                  className={`w-full px-3 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-bold ${
                    adminNewMenuFieldErrors.tenantId
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  } ${!adminNewMenuTenantId ? 'text-slate-500' : 'text-slate-900'}`}
                >
                  <option value="">-- Pilih Stan / Kantin Tujuan --</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.avatar} {t.name} ({t.location})
                    </option>
                  ))}
                </select>
                {adminNewMenuFieldErrors.tenantId && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {adminNewMenuFieldErrors.tenantId}
                  </p>
                )}
              </div>

              <MenuPhotoField
                value={adminNewMenuImageUrl}
                onChange={(url) => {
                  setAdminNewMenuImageUrl(url);
                  setAdminNewMenuFieldErrors((prev) => ({ ...prev, image: undefined }));
                }}
                onError={setAdminNewMenuError}
                label="Foto Menu"
                required
                errorMessage={adminNewMenuFieldErrors.image}
                chooseLabel="Pilih Foto"
                helperText="Setelah memilih foto, Anda bisa pangkas / geser / atur ukurannya sebelum diterapkan."
              />

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Nama Menu <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={adminNewMenuName}
                  onChange={(e) => {
                    setAdminNewMenuName(e.target.value);
                    setAdminNewMenuFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="Contoh: Es Teh Manis / Ayam Geprek"
                  className={`w-full px-3 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-semibold ${
                    adminNewMenuFieldErrors.name
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
                {adminNewMenuFieldErrors.name && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {adminNewMenuFieldErrors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Harga (Rp) <span className="text-rose-600">*</span>
                  </label>
                  <RupiahPriceInput
                    value={adminNewMenuPrice}
                    onChange={(val) => {
                      setAdminNewMenuPrice(val);
                      setAdminNewMenuFieldErrors((prev) => ({ ...prev, price: undefined }));
                    }}
                    placeholder="Contoh: 10.000"
                    hasError={Boolean(adminNewMenuFieldErrors.price)}
                  />
                  {adminNewMenuFieldErrors.price && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">
                      {adminNewMenuFieldErrors.price}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kategori <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={adminNewMenuCategory}
                    onChange={(e) => {
                      setAdminNewMenuCategory(
                        e.target.value as '' | 'makanan' | 'minuman' | 'snack'
                      );
                      setAdminNewMenuFieldErrors((prev) => ({ ...prev, category: undefined }));
                    }}
                    className={`w-full px-3 py-2 text-xs sm:text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900 font-semibold ${
                      adminNewMenuFieldErrors.category
                        ? 'border-rose-500 bg-rose-50/40'
                        : 'bg-slate-50 border-slate-300'
                    } ${!adminNewMenuCategory ? 'text-slate-500' : 'text-slate-900'}`}
                  >
                    <option value="">-- Pilih Kategori --</option>
                    <option value="makanan">Makanan</option>
                    <option value="minuman">Minuman</option>
                    <option value="snack">Camilan / Snack</option>
                  </select>
                  {adminNewMenuFieldErrors.category && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">
                      {adminNewMenuFieldErrors.category}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Deskripsi Singkat (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={adminNewMenuDesc}
                  onChange={(e) => setAdminNewMenuDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdminAddMenuOpen(false)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdminNewMenu}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isSavingAdminNewMenu ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Simpan Menu</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adminEditMenuTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Edit Menu ({adminEditMenuTarget.tenantName})</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdminEditMenuTarget(null)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminEditMenuError('');
                const cleanName = adminEditMenuName.trim();
                const parsedPrice = Number(adminEditMenuPrice.replace(/\D/g, ''));
                const editErrs: { name?: string; price?: string } = {};
                if (!cleanName) editErrs.name = 'Nama menu wajib diisi.';
                if (!parsedPrice || parsedPrice < 500) editErrs.price = 'Harga wajib diisi (min. Rp 500).';
                if (Object.keys(editErrs).length > 0) {
                  setAdminEditMenuFieldErrors(editErrs);
                  setAdminEditMenuError('Mohon perbaiki kolom wajib yang ditandai merah.');
                  return;
                }
                setAdminEditMenuFieldErrors({});
                setIsSavingAdminEditMenu(true);
                const ok = await updateMenuDetails(adminEditMenuTarget.id, {
                  name: cleanName,
                  price: parsedPrice,
                  description: adminEditMenuDesc.trim() || adminEditMenuTarget.description,
                  category: adminEditMenuCategory,
                  imageUrl: adminEditMenuImageUrl.trim() || adminEditMenuTarget.imageUrl,
                });
                setIsSavingAdminEditMenu(false);
                if (ok) {
                  showToast(`Menu "${cleanName}" berhasil diperbarui.`);
                  setAdminEditMenuTarget(null);
                } else {
                  setAdminEditMenuError('Gagal menyimpan perubahan menu.');
                }
              }}
              className="p-4 sm:p-5 space-y-3"
            >
              {adminEditMenuError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {adminEditMenuError}
                </div>
              )}

              <MenuPhotoField
                value={adminEditMenuImageUrl}
                fallbackPreviewUrl={adminEditMenuTarget.imageUrl}
                onChange={setAdminEditMenuImageUrl}
                onError={setAdminEditMenuError}
                label="Foto Menu"
                chooseLabel="Ganti Foto"
                allowRemove={false}
                helperText="Klik Ganti Foto atau Pangkas / Atur untuk menyesuaikan tampilan gambar."
              />
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Nama Menu <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={adminEditMenuName}
                  onChange={(e) => {
                    setAdminEditMenuName(e.target.value);
                    setAdminEditMenuFieldErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  className={`w-full px-3 py-2 text-xs sm:text-sm border rounded-lg font-semibold ${
                    adminEditMenuFieldErrors.name
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
                {adminEditMenuFieldErrors.name && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {adminEditMenuFieldErrors.name}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Harga (Rp) <span className="text-rose-600">*</span>
                  </label>
                  <RupiahPriceInput
                    value={adminEditMenuPrice}
                    onChange={(val) => {
                      setAdminEditMenuPrice(val);
                      setAdminEditMenuFieldErrors((prev) => ({ ...prev, price: undefined }));
                    }}
                    placeholder="Contoh: 10.000"
                    hasError={Boolean(adminEditMenuFieldErrors.price)}
                  />
                  {adminEditMenuFieldErrors.price && (
                    <p className="mt-1 text-[11px] font-bold text-rose-600">
                      {adminEditMenuFieldErrors.price}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Kategori <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={adminEditMenuCategory}
                    onChange={(e) =>
                      setAdminEditMenuCategory(e.target.value as 'makanan' | 'minuman' | 'snack')
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-300 rounded-lg font-semibold"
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
                  rows={2}
                  value={adminEditMenuDesc}
                  onChange={(e) => setAdminEditMenuDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdminEditMenuTarget(null)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdminEditMenu}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg cursor-pointer"
                >
                  {isSavingAdminEditMenu ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adminAddUserOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Tambah User / Akun Portal</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdminAddUserOpen(false)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setNewUserError('');
                if (!supabase) {
                  setNewUserError('Koneksi database belum tersedia.');
                  return;
                }
                const cleanUser = newUserUsername.trim().toLowerCase();
                const userFieldErrs: {
                  fullName?: string;
                  role?: string;
                  username?: string;
                  password?: string;
                  confirmPassword?: string;
                } = {};

                if (!newUserFullName.trim()) {
                  userFieldErrs.fullName =
                    newUserType === 'cashier'
                      ? 'Nama lengkap petugas wajib diisi.'
                      : 'Nama stan kantin wajib diisi.';
                }
                if (newUserType === 'cashier' && !newUserCashierRole) {
                  userFieldErrs.role = 'Pilih hak akses terlebih dahulu.';
                }
                if (!cleanUser) {
                  userFieldErrs.username = 'Username login wajib diisi.';
                } else if (/\s/.test(cleanUser)) {
                  userFieldErrs.username = 'Username tidak boleh mengandung spasi.';
                }
                if (!evaluateStrongPassword(newUserPassword).isValid) {
                  userFieldErrs.password =
                    'Password wajib min. 8 karakter (huruf besar, huruf kecil, angka, dan simbol, tanpa spasi).';
                }
                if (!newUserConfirmPassword) {
                  userFieldErrs.confirmPassword = 'Konfirmasi password wajib diisi.';
                } else if (newUserPassword !== newUserConfirmPassword) {
                  userFieldErrs.confirmPassword = 'Konfirmasi password belum cocok.';
                }

                if (Object.keys(userFieldErrs).length > 0) {
                  setNewUserFieldErrors(userFieldErrs);
                  setNewUserError('Mohon lengkapi seluruh kolom wajib yang ditandai merah.');
                  return;
                }
                setNewUserFieldErrors({});

                setIsSavingNewUser(true);
                try {
                  if (newUserType === 'cashier') {
                    const resolvedRole =
                      newUserCashierRole === 'admin_blu' ? 'admin_blu' : 'kasir';
                    const defaultCounter =
                      resolvedRole === 'admin_blu' ? 'Kantor Pengelola SBC' : 'Loket Sentral';
                    const { data, error } = await supabase.rpc('admin_create_cashier_user', {
                      p_username: cleanUser,
                      p_password: newUserPassword,
                      p_full_name: newUserFullName.trim(),
                      p_role: resolvedRole,
                      p_counter: newUserCounter.trim() || defaultCounter,
                    });
                    if (error) {
                      setNewUserError(error.message);
                      return;
                    }
                    const row = Array.isArray(data) ? data[0] : data;
                    if (!row?.ok) {
                      setNewUserError(row?.message || 'Gagal menambah user petugas.');
                      return;
                    }
                    showToast(`Akun "${cleanUser}" berhasil ditambahkan.`);
                    setAdminAddUserOpen(false);
                    fetchPortalUsers();
                  } else {
                    const slug = newUserFullName
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '')
                      .slice(0, 14);
                    const generatedTenantId = `t-${slug || Date.now().toString(36)}`;
                    const { data, error } = await supabase.rpc('admin_create_tenant_with_account', {
                      p_tenant_id: generatedTenantId,
                      p_tenant_name: newUserFullName.trim(),
                      p_category: newUserTenantCategory.trim() || 'Kuliner Kampus',
                      p_location: newUserTenantLocation.trim() || 'Stan Baru SBC',
                      p_avatar: newUserTenantAvatar,
                      p_queue_prefix: newUserQueuePrefix.trim() || 'E',
                      p_username: cleanUser,
                      p_password: newUserPassword,
                    });
                    if (error) {
                      setNewUserError(error.message);
                      return;
                    }
                    const row = Array.isArray(data) ? data[0] : data;
                    if (!row?.ok) {
                      setNewUserError(row?.message || 'Gagal menambah stan dan akun.');
                      return;
                    }
                    await refreshCloudData();
                    showToast(`Stan "${newUserFullName.trim()}" dan akun "${cleanUser}" berhasil dibuat!`);
                    setAdminAddUserOpen(false);
                    fetchPortalUsers();
                  }
                } finally {
                  setIsSavingNewUser(false);
                }
              }}
              className="p-4 sm:p-5 space-y-3 overflow-y-auto"
            >
              {newUserError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {newUserError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Jenis Akun yang Ditambahkan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNewUserType('cashier');
                      setNewUserFieldErrors({});
                      setNewUserError('');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                      newUserType === 'cashier'
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Kasir / Admin BLU
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewUserType('tenant');
                      setNewUserFieldErrors({});
                      setNewUserError('');
                    }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                      newUserType === 'tenant'
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Stan Baru + Akun Dapur
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  {newUserType === 'cashier' ? 'Nama Lengkap Petugas' : 'Nama Stan Kantin'}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={newUserFullName}
                  onChange={(e) => {
                    setNewUserFullName(e.target.value);
                    setNewUserFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  placeholder={
                    newUserType === 'cashier' ? 'Contoh: Siti Rahma' : 'Contoh: Warung Seblak 99'
                  }
                  className={`w-full px-3 py-2 text-xs sm:text-sm border rounded-lg font-semibold ${
                    newUserFieldErrors.fullName
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
                {newUserFieldErrors.fullName && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {newUserFieldErrors.fullName}
                  </p>
                )}
              </div>

              {newUserType === 'cashier' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Hak Akses <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={newUserCashierRole}
                      onChange={(e) => {
                        setNewUserCashierRole(e.target.value as '' | 'kasir' | 'admin_blu');
                        setNewUserFieldErrors((prev) => ({ ...prev, role: undefined }));
                      }}
                      className={`w-full px-3 py-2 text-xs border rounded-lg font-semibold ${
                        newUserFieldErrors.role
                          ? 'border-rose-500 bg-rose-50/40'
                          : 'bg-slate-50 border-slate-300'
                      } ${!newUserCashierRole ? 'text-slate-500' : 'text-slate-900'}`}
                    >
                      <option value="">-- Pilih Hak Akses --</option>
                      <option value="kasir">Kasir Loket</option>
                      <option value="admin_blu">Admin Keuangan BLU</option>
                    </select>
                    {newUserFieldErrors.role && (
                      <p className="mt-1 text-[11px] font-bold text-rose-600">
                        {newUserFieldErrors.role}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Lokasi Tugas (Opsional)
                    </label>
                    <input
                      type="text"
                      value={newUserCounter}
                      onChange={(e) => setNewUserCounter(e.target.value)}
                      placeholder={
                        newUserCashierRole === 'admin_blu'
                          ? 'Contoh: Kantor BLU SBC'
                          : 'Contoh: Meja Kasir 2'
                      }
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Lokasi Stan (Opsional)
                      </label>
                      <input
                        type="text"
                        value={newUserTenantLocation}
                        onChange={(e) => setNewUserTenantLocation(e.target.value)}
                        placeholder="Contoh: Stan 08 - Tengah"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Kode Antrean (Opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        value={newUserQueuePrefix}
                        onChange={(e) => setNewUserQueuePrefix(e.target.value.toUpperCase())}
                        placeholder="Contoh: E"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-bold uppercase"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Kategori &amp; Ikon Stan (Opsional)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newUserTenantCategory}
                        onChange={(e) => setNewUserTenantCategory(e.target.value)}
                        placeholder="Contoh: Kuliner Kampus"
                        className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                      />
                      <select
                        value={newUserTenantAvatar}
                        onChange={(e) => setNewUserTenantAvatar(e.target.value)}
                        className="px-2 py-2 text-base bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        {TENANT_AVATAR_PRESETS.map((em) => (
                          <option key={em} value={em}>
                            {em}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Username Login <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={newUserUsername}
                  onChange={(e) => {
                    setNewUserUsername(e.target.value);
                    setNewUserFieldErrors((prev) => ({ ...prev, username: undefined }));
                  }}
                  placeholder="tanpa spasi"
                  className={`w-full px-3 py-2 text-xs border rounded-lg font-mono font-bold ${
                    newUserFieldErrors.username
                      ? 'border-rose-500 bg-rose-50/40'
                      : 'bg-slate-50 border-slate-300'
                  }`}
                />
                {newUserFieldErrors.username && (
                  <p className="mt-1 text-[11px] font-bold text-rose-600">
                    {newUserFieldErrors.username}
                  </p>
                )}
              </div>

              <StrongPasswordField
                label="Password (Min. 8 Karakter)"
                required
                value={newUserPassword}
                onChange={(val) => {
                  setNewUserPassword(val);
                  setNewUserFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                confirmLabel="Konfirmasi Password"
                confirmValue={newUserConfirmPassword}
                onConfirmChange={(val) => {
                  setNewUserConfirmPassword(val);
                  setNewUserFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }}
                passwordError={newUserFieldErrors.password}
                confirmError={newUserFieldErrors.confirmPassword}
                disabled={isSavingNewUser}
              />

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdminAddUserOpen(false)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingNewUser}
                  className="flex-1 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg shadow-xs cursor-pointer"
                >
                  {isSavingNewUser ? 'Menyimpan...' : 'Simpan User Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetPwdTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full border border-slate-300 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="p-4 bg-blue-950 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-300" />
                <h3 className="text-sm font-black">Reset Password Akun</h3>
              </div>
              <button
                type="button"
                onClick={() => setResetPwdTarget(null)}
                className="p-1 rounded-md hover:bg-white/10 text-blue-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setResetPwdError('');
                if (!supabase) {
                  setResetPwdError('Koneksi database belum tersedia.');
                  return;
                }
                const resetErrs: { password?: string; confirmPassword?: string } = {};
                if (!evaluateStrongPassword(resetPwdValue).isValid) {
                  resetErrs.password =
                    'Password baru wajib min. 8 karakter (huruf besar, huruf kecil, angka, simbol, tanpa spasi).';
                }
                if (!resetPwdConfirmValue) {
                  resetErrs.confirmPassword = 'Konfirmasi password baru wajib diisi.';
                } else if (resetPwdValue !== resetPwdConfirmValue) {
                  resetErrs.confirmPassword = 'Konfirmasi password baru belum cocok.';
                }
                if (Object.keys(resetErrs).length > 0) {
                  setResetPwdFieldErrors(resetErrs);
                  setResetPwdError('Mohon perbaiki kolom yang ditandai merah.');
                  return;
                }
                setResetPwdFieldErrors({});
                setIsSavingResetPwd(true);
                try {
                  const { data, error } = await supabase.rpc('admin_reset_user_password', {
                    p_account_type: resetPwdTarget.account_type,
                    p_username: resetPwdTarget.username,
                    p_new_password: resetPwdValue,
                  });
                  if (error) {
                    setResetPwdError(error.message);
                    return;
                  }
                  const row = Array.isArray(data) ? data[0] : data;
                  if (!row?.ok) {
                    setResetPwdError(row?.message || 'Gagal memperbarui password.');
                    return;
                  }
                  showToast(`Password untuk "${resetPwdTarget.username}" berhasil direset.`);
                  setResetPwdTarget(null);
                } finally {
                  setIsSavingResetPwd(false);
                }
              }}
              className="p-4 space-y-3 text-xs overflow-y-auto"
            >
              {resetPwdError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  {resetPwdError}
                </div>
              )}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Akun Target:</span>
                <strong className="text-slate-900">
                  {resetPwdTarget.display_name} ({resetPwdTarget.username})
                </strong>
              </div>
              <StrongPasswordField
                label="Password Baru (Min. 8 Karakter)"
                required
                value={resetPwdValue}
                onChange={(val) => {
                  setResetPwdValue(val);
                  setResetPwdFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Masukkan password baru yang kuat..."
                confirmLabel="Konfirmasi Password Baru"
                confirmValue={resetPwdConfirmValue}
                onConfirmChange={(val) => {
                  setResetPwdConfirmValue(val);
                  setResetPwdFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }}
                confirmPlaceholder="Ulangi password baru..."
                passwordError={resetPwdFieldErrors.password}
                confirmError={resetPwdFieldErrors.confirmPassword}
                disabled={isSavingResetPwd}
              />
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetPwdTarget(null)}
                  className="flex-1 py-2 bg-white border border-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingResetPwd}
                  className="flex-1 py-2 bg-blue-900 hover:bg-blue-800 text-white font-extrabold rounded-lg cursor-pointer"
                >
                  {isSavingResetPwd ? 'Menyimpan...' : 'Simpan Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteUserTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-rose-50 border-b border-rose-200 text-rose-950 flex items-center justify-between">
              <h3 className="text-sm font-black">Hapus Akun Petugas?</h3>
              <button
                type="button"
                onClick={() => setDeleteUserTarget(null)}
                className="p-1 rounded-md hover:bg-black/5 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-700">
              <p>
                Akun <strong>{deleteUserTarget.display_name}</strong> (
                <code className="font-mono">{deleteUserTarget.username}</code>) akan dihapus dari daftar login petugas kasir/admin.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteUserTarget(null)}
                  className="flex-1 py-2 bg-white border border-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeletingUser}
                  onClick={async () => {
                    if (!supabase) return;
                    setIsDeletingUser(true);
                    try {
                      const { data, error } = await supabase.rpc('admin_delete_cashier_user', {
                        p_username: deleteUserTarget.username,
                        p_actor_username: currentUser.username,
                      });
                      if (error) {
                        showToast(`Gagal menghapus akun: ${error.message}`);
                        return;
                      }
                      const row = Array.isArray(data) ? data[0] : data;
                      if (!row?.ok) {
                        showToast(row?.message || 'Gagal menghapus akun.');
                        return;
                      }
                      showToast(`Akun "${deleteUserTarget.username}" berhasil dihapus.`);
                      setDeleteUserTarget(null);
                      fetchPortalUsers();
                    } finally {
                      setIsDeletingUser(false);
                    }
                  }}
                  className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-lg cursor-pointer"
                >
                  {isDeletingUser ? 'Menghapus...' : 'Ya, Hapus Akun'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thermal Receipt Print Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setReceiptOrder(null)}
          />
          <div className="relative bg-white rounded-lg max-w-sm w-full shadow-2xl border border-slate-300 z-10 overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between print:hidden">
              <span className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5">
                <Printer className="w-4 h-4" />
                <span>Pratinjau Struk Thermal BLU</span>
              </span>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="p-1 text-slate-500 hover:text-slate-800 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div id="thermal-receipt-print" className="p-5 font-mono text-xs text-slate-900 space-y-3 bg-white">
              <div className="text-center border-b border-dashed border-slate-400 pb-2.5">
                <p className="font-black text-sm">SENTRA KULINER SBC FOOD</p>
                <p className="text-[10px]">BLU UIN RADEN FATAH PALEMBANG</p>
                <p className="text-[10px] text-slate-600 mt-0.5">Struk Pembayaran Resmi Terpusat</p>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5">
                <div className="flex justify-between">
                  <span>No. Order:</span>
                  <strong>{receiptOrder.id}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Waktu:</span>
                  <span>{receiptOrder.createdAt} WIB</span>
                </div>
                <div className="flex justify-between">
                  <span>Pemesan:</span>
                  <strong>{receiptOrder.customerName}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Layanan:</span>
                  <span>
                    {receiptOrder.tableNumber === 'Takeaway'
                      ? 'Takeaway'
                      : `Meja ${receiptOrder.tableNumber}`}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 border-b border-dashed border-slate-400 pb-2.5">
                {receiptOrder.tenantOrders.map((sub) => (
                  <div key={sub.tenantId} className="space-y-1">
                    <div className="flex justify-between font-black text-[11px]">
                      <span>{sub.tenantName}</span>
                      <span>
                        [
                        {receiptOrder.tableNumber === 'Takeaway'
                          ? 'Bungkus'
                          : `Meja ${receiptOrder.tableNumber}`}
                        ]
                      </span>
                    </div>
                    {sub.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between text-[11px]">
                        <span>
                          {it.quantity}x {it.menuName}
                        </span>
                        <span>{formatRupiah(it.price * it.quantity)}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-400 pb-2.5">
                <div className="flex justify-between text-xs font-black">
                  <span>TOTAL BAYAR</span>
                  <span>{formatRupiah(receiptOrder.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Metode:</span>
                  <span>
                    {receiptOrder.paymentMethod === 'qris' ? 'QRIS SENTRAL' : 'TUNAI LOKET'}
                  </span>
                </div>
                {auditMap[receiptOrder.id]?.cashReceived !== undefined && (
                  <>
                    <div className="flex justify-between">
                      <span>Tunai Diterima:</span>
                      <span>{formatRupiah(auditMap[receiptOrder.id].cashReceived!)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Kembalian:</span>
                      <span>{formatRupiah(auditMap[receiptOrder.id].changeAmount || 0)}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="text-center space-y-1 pt-1">
                <span className="inline-block border-2 border-slate-900 px-3 py-0.5 font-black text-xs tracking-widest">
                  *** LUNAS ***
                </span>
                <p className="text-[10px] text-slate-600 pt-1">
                  Kasir: {auditMap[receiptOrder.id]?.verifiedBy || currentUser.fullName}
                </p>
                <p className="text-[10px] text-slate-600">
                  Sebutkan nama pemesan & nomor meja di stan masing-masing.
                </p>
              </div>
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="flex-1 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold text-xs rounded-lg cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-2 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-xs rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Struk</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Perubahan Status Menu / Operasional Stan */}
      {confirmToggleAction && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-sm w-full border border-slate-300 shadow-2xl overflow-hidden">
            <div className="p-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0" />
                <h3 className="text-sm font-black text-amber-950">
                  {confirmToggleAction.kind === 'menu'
                    ? confirmToggleAction.nextSoldOut
                      ? 'Konfirmasi Tandai Stok Habis'
                      : 'Konfirmasi Aktifkan Menu'
                    : confirmToggleAction.nextOpen
                      ? 'Konfirmasi Buka Operasional Stan'
                      : 'Konfirmasi Tutup Operasional Stan'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmToggleAction(null)}
                className="p-1 rounded-md hover:bg-amber-100 text-amber-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              {confirmToggleAction.kind === 'menu' ? (
                <>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <img
                      src={confirmToggleAction.menu.imageUrl}
                      alt={confirmToggleAction.menu.name}
                      className="w-12 h-12 rounded-md object-cover border border-slate-300 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-blue-800 block">
                        {confirmToggleAction.menu.tenantName}
                      </span>
                      <strong className="text-slate-900 text-xs block truncate">
                        {confirmToggleAction.menu.name}
                      </strong>
                      <span className="text-slate-600 font-semibold">
                        Status saat ini:{' '}
                        <strong>{confirmToggleAction.nextSoldOut ? 'Tersedia' : 'Habis'}</strong>
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {confirmToggleAction.nextSoldOut
                      ? 'Menu ini akan langsung ditandai HABIS dan tidak dapat dipesan mahasiswa hingga diaktifkan kembali.'
                      : 'Menu ini akan diaktifkan kembali sebagai TERSEDIA dan bisa langsung dipesan di katalog mahasiswa.'}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-2xl shrink-0">{confirmToggleAction.tenant.avatar}</span>
                    <div className="min-w-0">
                      <strong className="text-slate-900 text-sm block truncate">
                        {confirmToggleAction.tenant.name}
                      </strong>
                      <span className="text-[11px] text-slate-500 block">
                        {confirmToggleAction.tenant.location}
                      </span>
                      <span className="text-slate-600 font-semibold">
                        Status saat ini:{' '}
                        <strong>{confirmToggleAction.nextOpen ? 'Tutup' : 'Buka'}</strong>
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    {confirmToggleAction.nextOpen
                      ? 'Stan ini akan DIBUKA kembali sehingga seluruh menunya dapat dipesan oleh mahasiswa dan masuk ke layar dapur.'
                      : 'Perhatian Admin BLU: jika stan ini DITUTUP, seluruh pemesanan mahasiswa ke stan ini akan langsung dihentikan sementara hingga dibuka kembali.'}
                  </p>
                </>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmToggleAction(null)}
                  className="flex-1 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmToggleAction.kind === 'menu') {
                      const { menu, nextSoldOut } = confirmToggleAction;
                      toggleMenuAvailability(menu.id);
                      showToast(
                        nextSoldOut
                          ? `Menu "${menu.name}" ditandai stok habis.`
                          : `Menu "${menu.name}" diaktifkan kembali.`
                      );
                    } else {
                      const { tenant, nextOpen } = confirmToggleAction;
                      toggleTenantOpen(tenant.id);
                      showToast(
                        nextOpen
                          ? `${tenant.name} dibuka kembali oleh Admin BLU.`
                          : `${tenant.name} ditutup oleh Admin BLU.`
                      );
                    }
                    setConfirmToggleAction(null);
                  }}
                  className={`flex-1 py-2.5 text-white font-extrabold rounded-lg cursor-pointer ${
                    (confirmToggleAction.kind === 'menu' && confirmToggleAction.nextSoldOut) ||
                    (confirmToggleAction.kind === 'tenant' && !confirmToggleAction.nextOpen)
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  {confirmToggleAction.kind === 'menu'
                    ? confirmToggleAction.nextSoldOut
                      ? 'Ya, Tandai Habis'
                      : 'Ya, Aktifkan'
                    : confirmToggleAction.nextOpen
                      ? 'Ya, Buka Stan'
                      : 'Ya, Tutup Stan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
