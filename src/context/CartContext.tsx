'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { MenuItem, CartItem, Order, TenantSubOrder, MenuReview, Tenant } from '@/types';
import { MENU_ITEMS, TENANTS } from '@/data/mockData';
import { classifyReviewSentiment } from '@/lib/sentiment';
import { supabase } from '@/lib/supabase';

interface TenantGroup {
  tenantId: string;
  tenantName: string;
  items: CartItem[];
  subtotal: number;
}

export type SyncStatus = 'connecting' | 'connected' | 'needs_policy' | 'offline';

export const QRIS_TIMEOUT_MS = 10 * 60 * 1000;
export const CASH_TIMEOUT_MS = 15 * 60 * 1000;

export interface TenantOperatingHours {
  mode: 'biasa' | 'custom';
  openTime: string;
  closeTime: string;
}

export const DEFAULT_OPERATING_HOURS: TenantOperatingHours = {
  mode: 'biasa',
  openTime: '07:30',
  closeTime: '17:00',
};

export function getOrderDeadlineMs(
  ord: Pick<Order, 'paymentMethod' | 'createdAtTimestamp'>
): number {
  const baseTs = ord.createdAtTimestamp || Date.now();
  return baseTs + (ord.paymentMethod === 'qris' ? QRIS_TIMEOUT_MS : CASH_TIMEOUT_MS);
}

export function formatCountdownMs(remainingMs: number): string {
  const clamped = Math.max(0, Math.floor(remainingMs / 1000));
  const mins = Math.floor(clamped / 60)
    .toString()
    .padStart(2, '0');
  const secs = (clamped % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (item: MenuItem, notes?: string) => void;
  updateQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  customerName: string;
  setCustomerName: (name: string) => void;
  tableNumber: string;
  setTableNumber: (table: string) => void;
  orderType: 'dine-in' | 'takeaway';
  setOrderType: (type: 'dine-in' | 'takeaway') => void;
  totalItems: number;
  totalPrice: number;
  tenantGroups: TenantGroup[];
  orders: Order[];
  createOrder: (paymentMethod: 'qris' | 'tunai_kasir') => Order;
  createWalkInOrder: (params: {
    customerName: string;
    tableNumber: string;
    orderType: 'dine-in' | 'takeaway';
    paymentMethod: 'qris' | 'tunai_kasir';
    items: CartItem[];
    verifiedBy?: string;
    verifiedRole?: string;
  }) => Order;
  activeOrder: Order | null;
  setActiveOrder: (order: Order | null) => void;
  showTableModal: boolean;
  setShowTableModal: (show: boolean) => void;
  updateTenantOrderStatus: (
    orderId: string,
    tenantId: string,
    status: 'antri' | 'dimasak' | 'siap' | 'selesai'
  ) => void;
  confirmOrderPayment: (
    orderId: string,
    verifier?: { verifiedBy?: string; verifiedRole?: string }
  ) => void;
  cancelOrder: (orderId: string, reason?: 'manual' | 'expired') => void;
  bluFeePercent: number;
  setBluFeePercent: (pct: number) => void;
  closedTenants: string[];
  soldOutMenuIds: string[];
  tenants: Tenant[];
  menuItems: MenuItem[];
  reviews: MenuReview[];
  addMenuReview: (params: {
    menuId: string;
    tenantId: string;
    orderId: string;
    rating: number;
    comment: string;
  }) => { ok: boolean; review?: MenuReview; message?: string };
  deleteReview: (reviewId: string) => Promise<{ ok: boolean; error?: string }>;
  toggleTenantOpen: (tenantId: string) => void;
  setTenantOperatingHours: (
    tenantId: string,
    hours: TenantOperatingHours
  ) => Promise<{ ok: boolean; error?: string }>;
  getTenantOperatingHours: (tenantId: string) => TenantOperatingHours;
  toggleMenuAvailability: (menuId: string) => void;
  resetTenantStock: (menuIds: string[]) => void;
  updateMenuDetails: (
    menuId: string,
    updates: {
      name: string;
      price: number;
      description: string;
      category: 'makanan' | 'minuman' | 'snack';
      imageUrl?: string;
    }
  ) => Promise<boolean>;
  addMenuItem: (params: {
    tenantId: string;
    tenantName: string;
    name: string;
    price: number;
    description: string;
    category: 'makanan' | 'minuman' | 'snack';
    imageUrl: string;
  }) => Promise<{ ok: boolean; item?: MenuItem; error?: string }>;
  isTenantOpen: (tenantId: string) => boolean;
  isMenuAvailable: (menuId: string, tenantId?: string) => boolean;
  refreshCloudData: () => Promise<void>;
  syncStatus: SyncStatus;
  isOrdersReady: boolean;
}

interface DbOrderRow {
  id: string;
  customer_name: string;
  table_number: string;
  order_type: 'dine-in' | 'takeaway';
  payment_method: 'qris' | 'tunai_kasir';
  payment_status: 'menunggu_pembayaran' | 'lunas' | 'dibatalkan';
  overall_status: 'diproses' | 'siap_ambil' | 'selesai' | 'dibatalkan';
  total_amount: number;
  verified_by?: string | null;
  verified_role?: string | null;
  verified_at?: string | null;
  created_at: string;
  tenant_orders?: Array<{
    id: string;
    tenant_id: string;
    tenant_name: string;
    queue_number: string;
    status: 'antri' | 'dimasak' | 'siap' | 'selesai' | 'dibatalkan';
    subtotal: number;
    order_items?: Array<{
      menu_id: string;
      menu_name: string;
      price: number;
      quantity: number;
      notes: string | null;
    }>;
  }>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY_ORDERS = 'sbc_food_orders_v1';
const STORAGE_KEY_CANCELLED_ARCHIVE = 'sbc_food_cancelled_orders_v1';
const STORAGE_KEY_CART = 'sbc_food_cart_v1';
const STORAGE_KEY_TABLE = 'sbc_food_table_v1';
const STORAGE_KEY_TYPE = 'sbc_food_type_v1';
const STORAGE_KEY_CLOSED_TENANTS = 'sbc_food_closed_tenants_v1';
const STORAGE_KEY_SOLD_OUT_MENUS = 'sbc_food_sold_out_menus_v1';
const STORAGE_KEY_REVIEWS = 'sbc_food_reviews_v2';
const STORAGE_KEY_TENANT_HOURS = 'sbc_food_tenant_hours_v1';
const STORAGE_KEY_BLU_FEE = 'sbc_blu_fee_percent_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('');
  const [tableNumber, setTableNumber] = useState<string>('');
  const [orderType, setOrderType] = useState<'dine-in' | 'takeaway'>('dine-in');
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [showTableModal, setShowTableModal] = useState<boolean>(false);
  const [closedTenants, setClosedTenants] = useState<string[]>([]);
  const [soldOutMenuIds, setSoldOutMenuIds] = useState<string[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>(TENANTS);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [reviews, setReviews] = useState<MenuReview[]>([]);
  const [tenantHoursMap, setTenantHoursMap] = useState<Record<string, TenantOperatingHours>>({});
  const [bluFeePercent, setBluFeePercentState] = useState<number>(10);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(supabase ? 'connecting' : 'offline');
  const [isOrdersReady, setIsOrdersReady] = useState<boolean>(!supabase);

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadFromStorage = useCallback(() => {
    try {
      const savedOrders = localStorage.getItem(STORAGE_KEY_ORDERS);
      if (savedOrders) setOrders(JSON.parse(savedOrders));

      const savedCart = localStorage.getItem(STORAGE_KEY_CART);
      if (savedCart) setCart(JSON.parse(savedCart));

      const savedTable = localStorage.getItem(STORAGE_KEY_TABLE);
      const savedType = localStorage.getItem(STORAGE_KEY_TYPE) as 'dine-in' | 'takeaway' | null;

      if (savedTable) setTableNumber(savedTable);
      if (savedType) setOrderType(savedType);

      const savedClosed = localStorage.getItem(STORAGE_KEY_CLOSED_TENANTS);
      if (savedClosed) setClosedTenants(JSON.parse(savedClosed));

      const savedSoldOut = localStorage.getItem(STORAGE_KEY_SOLD_OUT_MENUS);
      if (savedSoldOut) setSoldOutMenuIds(JSON.parse(savedSoldOut));

      const savedReviews = localStorage.getItem(STORAGE_KEY_REVIEWS);
      if (savedReviews) setReviews(JSON.parse(savedReviews));

      const savedHours = localStorage.getItem(STORAGE_KEY_TENANT_HOURS);
      if (savedHours) setTenantHoursMap(JSON.parse(savedHours));

      const savedBluFee = localStorage.getItem(STORAGE_KEY_BLU_FEE);
      if (savedBluFee && ['5', '10', '15'].includes(savedBluFee)) {
        setBluFeePercentState(Number(savedBluFee));
      }
    } catch {
      // LocalStorage fallback
    }
  }, []);

  const fetchCloudData = useCallback(async () => {
    if (!supabase) {
      setSyncStatus('offline');
      setIsOrdersReady(true);
      return;
    }

    try {
      let tenantsRes = await supabase
        .from('tenants')
        .select('id, name, category, location, rating, is_open, avatar, open_time, close_time, schedule_mode');

      if (tenantsRes.error) {
        const fallbackTenantsRes = await supabase
          .from('tenants')
          .select('id, name, category, location, rating, is_open, avatar');
        tenantsRes = fallbackTenantsRes as typeof tenantsRes;
      }

      const [menusRes, ordersRes, reviewsRes, settingsRes] = await Promise.all([
        supabase
          .from('menus')
          .select('id, tenant_id, name, description, price, category, image_url, is_popular, is_available, spicy_level')
          .order('id', { ascending: true }),
        supabase
          .from('orders')
          .select(
            '*, tenant_orders(id, tenant_id, tenant_name, queue_number, status, subtotal, order_items(menu_id, menu_name, price, quantity, notes))'
          )
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('reviews')
          .select(
            'id, menu_id, tenant_id, verified_order_id, customer_name, rating, comment, sentiment, created_at'
          )
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('app_settings')
          .select('key, value')
          .eq('key', 'blu_fee_percent')
          .maybeSingle(),
      ]);

      if (!settingsRes.error && settingsRes.data?.value) {
        const parsedFee = Number(settingsRes.data.value);
        if ([5, 10, 15].includes(parsedFee)) {
          setBluFeePercentState(parsedFee);
          try {
            localStorage.setItem(STORAGE_KEY_BLU_FEE, String(parsedFee));
          } catch {
            // Fallback
          }
        }
      }

      if (tenantsRes.error || menusRes.error || ordersRes.error) {
        setSyncStatus('offline');
        return;
      }

      if (!tenantsRes.data || tenantsRes.data.length === 0) {
        setSyncStatus('needs_policy');
        return;
      }

      setSyncStatus('connected');

      const mappedTenants: Tenant[] = (
        tenantsRes.data as Array<{
          id: string;
          name?: string | null;
          category?: string | null;
          location?: string | null;
          rating?: number | null;
          is_open?: boolean;
          avatar?: string | null;
        }>
      ).map((t) => {
        const fallback = TENANTS.find((ft) => ft.id === t.id);
        return {
          id: t.id,
          name: t.name || fallback?.name || t.id,
          category: t.category || fallback?.category || 'Kuliner Kampus',
          location: t.location || fallback?.location || 'Sentra SBC',
          rating: typeof t.rating === 'number' ? Number(t.rating) : fallback?.rating ?? 4.8,
          isOpen: typeof t.is_open === 'boolean' ? t.is_open : true,
          avatar: t.avatar || fallback?.avatar || '🍽️',
        };
      });
      setTenants(mappedTenants);

      const nextClosed = tenantsRes.data
        .filter((t: { id: string; is_open: boolean }) => !t.is_open)
        .map((t: { id: string }) => t.id);
      setClosedTenants(nextClosed);

      const nextHoursFromCloud: Record<string, TenantOperatingHours> = {};
      (
        tenantsRes.data as Array<{
          id: string;
          open_time?: string | null;
          close_time?: string | null;
          schedule_mode?: string | null;
        }>
      ).forEach((t) => {
        if (t.open_time && t.close_time) {
          nextHoursFromCloud[t.id] = {
            mode: t.schedule_mode === 'custom' ? 'custom' : 'biasa',
            openTime: t.open_time,
            closeTime: t.close_time,
          };
        }
      });
      if (Object.keys(nextHoursFromCloud).length > 0) {
        setTenantHoursMap((prev) => {
          const merged = { ...prev, ...nextHoursFromCloud };
          try {
            localStorage.setItem(STORAGE_KEY_TENANT_HOURS, JSON.stringify(merged));
          } catch {
            // Fallback
          }
          return merged;
        });
      }

      if (!reviewsRes.error && reviewsRes.data) {
        const mappedReviews: MenuReview[] = (
          reviewsRes.data as Array<{
            id: string;
            menu_id: string;
            tenant_id: string;
            verified_order_id: string;
            customer_name: string;
            rating: number;
            comment: string;
            sentiment: 'positive' | 'negative';
            created_at: string;
          }>
        ).map((r) => ({
          id: r.id,
          menuId: r.menu_id,
          tenantId: r.tenant_id,
          verifiedOrderId: r.verified_order_id,
          customerName: r.customer_name,
          rating: r.rating,
          comment: r.comment,
          sentiment: r.sentiment,
          createdAt: new Date(r.created_at).toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }),
        }));
        setReviews(mappedReviews);
        try {
          localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(mappedReviews));
        } catch {
          // Fallback
        }
      }

      const nextSoldOut = (menusRes.data || [])
        .filter((m: { id: string; is_available: boolean }) => !m.is_available)
        .map((m: { id: string }) => m.id);
      setSoldOutMenuIds(nextSoldOut);

      if (menusRes.data && menusRes.data.length > 0) {
        const tenantNameMap = new Map<string, string>(
          (tenantsRes.data || []).map((t: { id: string; name?: string }) => [
            t.id,
            t.name || TENANTS.find((tn) => tn.id === t.id)?.name || t.id,
          ])
        );
        const mappedMenus: MenuItem[] = (
          menusRes.data as Array<{
            id: string;
            tenant_id: string;
            name: string;
            description: string;
            price: number;
            category: 'makanan' | 'minuman' | 'snack';
            image_url: string;
            is_popular: boolean;
            is_available: boolean;
            spicy_level?: number | null;
          }>
        ).map((m) => ({
          id: m.id,
          tenantId: m.tenant_id,
          tenantName:
            tenantNameMap.get(m.tenant_id) ||
            TENANTS.find((tn) => tn.id === m.tenant_id)?.name ||
            m.tenant_id,
          name: m.name,
          description: m.description,
          price: m.price,
          category: m.category,
          imageUrl: m.image_url,
          isPopular: m.is_popular,
          isAvailable: m.is_available,
          spicyLevel: m.spicy_level || undefined,
        }));
        mappedMenus.sort((a, b) =>
          a.id.localeCompare(b.id, undefined, { numeric: true })
        );
        setMenuItems(mappedMenus);
      }

      const mappedOrders: Order[] = ((ordersRes.data || []) as unknown as DbOrderRow[]).map(
        (row) => {
          const ts = new Date(row.created_at).getTime();
          const createdTs = Number.isNaN(ts) ? Date.now() : ts;
          const isExpired =
            row.payment_status === 'menunggu_pembayaran' &&
            Date.now() >=
            getOrderDeadlineMs({
              paymentMethod: row.payment_method,
              createdAtTimestamp: createdTs,
            });

          const verifiedTsRaw = row.verified_at ? new Date(row.verified_at).getTime() : NaN;
          const verifiedTs = Number.isNaN(verifiedTsRaw) ? undefined : verifiedTsRaw;

          return {
            id: row.id,
            customerName: row.customer_name,
            tableNumber: row.table_number,
            orderType: row.order_type,
            paymentMethod: row.payment_method,
            paymentStatus: isExpired ? 'dibatalkan' : row.payment_status,
            overallStatus: isExpired ? 'dibatalkan' : row.overall_status,
            cancelReason: isExpired ? 'expired' : undefined,
            verifiedBy: row.verified_by || undefined,
            verifiedRole: row.verified_role || undefined,
            verifiedAt: row.verified_at
              ? new Date(row.verified_at).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : undefined,
            verifiedAtTimestamp: verifiedTs,
            createdAt: new Date(row.created_at).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            createdAtTimestamp: createdTs,
            totalAmount: row.total_amount,
            tenantOrders: (row.tenant_orders || []).map((to) => ({
              tenantId: to.tenant_id,
              tenantName: to.tenant_name,
              queueNumber: to.queue_number,
              status: isExpired ? 'dibatalkan' : to.status,
              subtotal: to.subtotal,
              items: (to.order_items || []).map((it) => ({
                menuId: it.menu_id,
                menuName: it.menu_name,
                tenantId: to.tenant_id,
                tenantName: to.tenant_name,
                price: it.price,
                quantity: it.quantity,
                notes: it.notes || undefined,
              })),
            })),
          };
        }
      );

      // Merge any locally cancelled orders that were removed from DB via fallback DELETE
      let mergedOrders = mappedOrders;
      try {
        const archivedRaw = localStorage.getItem(STORAGE_KEY_CANCELLED_ARCHIVE);
        if (archivedRaw) {
          const archived = JSON.parse(archivedRaw) as Order[];
          const cloudIds = new Set(mappedOrders.map((o) => o.id));
          const missingCancelled = archived.filter((o) => !cloudIds.has(o.id));
          if (missingCancelled.length > 0) {
            mergedOrders = [...mappedOrders, ...missingCancelled].sort(
              (a, b) => (b.createdAtTimestamp || 0) - (a.createdAtTimestamp || 0)
            );
          }
        }
      } catch {
        // Fallback
      }

      setOrders(mergedOrders);
      try {
        localStorage.setItem(STORAGE_KEY_CLOSED_TENANTS, JSON.stringify(nextClosed));
        localStorage.setItem(STORAGE_KEY_SOLD_OUT_MENUS, JSON.stringify(nextSoldOut));
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(mergedOrders));
      } catch {
        // Fallback
      }

      setActiveOrder((prevActive) => {
        if (!prevActive) return null;
        return mergedOrders.find((o) => o.id === prevActive.id) || prevActive;
      });
    } catch {
      setSyncStatus('offline');
    } finally {
      setIsOrdersReady(true);
    }
  }, []);

  const scheduleCloudSync = useCallback(() => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      fetchCloudData();
    }, 350);
  }, [fetchCloudData]);

  useEffect(() => {
    loadFromStorage();
    fetchCloudData();

    const urlParams = new URLSearchParams(window.location.search);
    const rawTableParam = urlParams.get('meja') || urlParams.get('table');
    const parsedTableNum = rawTableParam ? Number.parseInt(rawTableParam.trim(), 10) : NaN;
    if (!Number.isNaN(parsedTableNum) && parsedTableNum >= 1 && parsedTableNum <= 30) {
      const normalizedTable = parsedTableNum.toString().padStart(2, '0');
      setTableNumber(normalizedTable);
      setOrderType('dine-in');
      setShowTableModal(false);
      try {
        localStorage.setItem(STORAGE_KEY_TABLE, normalizedTable);
        localStorage.setItem(STORAGE_KEY_TYPE, 'dine-in');
      } catch {
        // Fallback
      }
    } else {
      const savedTable = localStorage.getItem(STORAGE_KEY_TABLE);
      if (!savedTable) setShowTableModal(true);
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === STORAGE_KEY_ORDERS ||
        e.key === STORAGE_KEY_CART ||
        e.key === STORAGE_KEY_CLOSED_TENANTS ||
        e.key === STORAGE_KEY_SOLD_OUT_MENUS ||
        e.key === STORAGE_KEY_REVIEWS ||
        e.key === STORAGE_KEY_TENANT_HOURS ||
        e.key === STORAGE_KEY_BLU_FEE
      ) {
        loadFromStorage();
      }
    };

    const handleFocus = () => {
      fetchCloudData();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('focus', handleFocus);

    const pollInterval = supabase ? setInterval(fetchCloudData, 4000) : null;

    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    if (supabase) {
      channel = supabase
        .channel('sbc-food-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tenants' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'menus' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tenant_orders' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reviews' }, scheduleCloudSync)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'app_settings' }, scheduleCloudSync)
        .subscribe();
    }

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('focus', handleFocus);
      if (pollInterval) clearInterval(pollInterval);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      if (supabase && channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [loadFromStorage, fetchCloudData, scheduleCloudSync]);

  const handleSetTable = (table: string) => {
    setTableNumber(table);
    try {
      localStorage.setItem(STORAGE_KEY_TABLE, table);
    } catch {
      // LocalStorage fallback
    }
  };

  const handleSetOrderType = (type: 'dine-in' | 'takeaway') => {
    setOrderType(type);
    try {
      localStorage.setItem(STORAGE_KEY_TYPE, type);
    } catch {
      // LocalStorage fallback
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CART, JSON.stringify(cart));
    } catch {
      // LocalStorage fallback
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
    } catch {
      // LocalStorage fallback
    }
  }, [orders]);

  const isTenantOpen = useCallback(
    (tenantId: string) => !closedTenants.includes(tenantId),
    [closedTenants]
  );

  const isMenuAvailable = useCallback(
    (menuId: string, tenantId?: string) => {
      if (soldOutMenuIds.includes(menuId)) return false;
      if (tenantId && closedTenants.includes(tenantId)) return false;
      return true;
    },
    [soldOutMenuIds, closedTenants]
  );

  const toggleTenantOpen = (tenantId: string) => {
    const currentlyClosed = closedTenants.includes(tenantId);
    const nextIsOpen = currentlyClosed;

    setClosedTenants((prev) => {
      const updated = currentlyClosed
        ? prev.filter((id) => id !== tenantId)
        : [...prev, tenantId];
      try {
        localStorage.setItem(STORAGE_KEY_CLOSED_TENANTS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    if (supabase) {
      supabase
        .from('tenants')
        .update({ is_open: nextIsOpen })
        .eq('id', tenantId)
        .then(({ error }) => {
          if (!error) scheduleCloudSync();
        });
    }
  };

  const setTenantOperatingHours = async (
    tenantId: string,
    hours: TenantOperatingHours
  ): Promise<{ ok: boolean; error?: string }> => {
    setTenantHoursMap((prev) => {
      const next = { ...prev, [tenantId]: hours };
      try {
        localStorage.setItem(STORAGE_KEY_TENANT_HOURS, JSON.stringify(next));
      } catch {
        // Fallback
      }
      return next;
    });

    if (supabase) {
      const { error } = await supabase
        .from('tenants')
        .update({
          open_time: hours.openTime,
          close_time: hours.closeTime,
          schedule_mode: hours.mode,
        })
        .eq('id', tenantId);

      if (error) {
        return { ok: false, error: error.message };
      }
      scheduleCloudSync();
      return { ok: true };
    }
    return { ok: true };
  };

  const getTenantOperatingHours = useCallback(
    (tenantId: string): TenantOperatingHours => {
      return tenantHoursMap[tenantId] || DEFAULT_OPERATING_HOURS;
    },
    [tenantHoursMap]
  );

  const toggleMenuAvailability = (menuId: string) => {
    const currentlySoldOut = soldOutMenuIds.includes(menuId);
    const nextAvailable = currentlySoldOut;

    setSoldOutMenuIds((prev) => {
      const updated = currentlySoldOut
        ? prev.filter((id) => id !== menuId)
        : [...prev, menuId];
      try {
        localStorage.setItem(STORAGE_KEY_SOLD_OUT_MENUS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    if (supabase) {
      supabase
        .from('menus')
        .update({ is_available: nextAvailable })
        .eq('id', menuId)
        .then(({ error }) => {
          if (!error) scheduleCloudSync();
        });
    }
  };

  const resetTenantStock = (menuIds: string[]) => {
    setSoldOutMenuIds((prev) => {
      const updated = prev.filter((id) => !menuIds.includes(id));
      try {
        localStorage.setItem(STORAGE_KEY_SOLD_OUT_MENUS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    if (supabase && menuIds.length > 0) {
      supabase
        .from('menus')
        .update({ is_available: true })
        .in('id', menuIds)
        .then(({ error }) => {
          if (!error) scheduleCloudSync();
        });
    }
  };

  const updateMenuDetails = async (
    menuId: string,
    updates: {
      name: string;
      price: number;
      description: string;
      category: 'makanan' | 'minuman' | 'snack';
      imageUrl?: string;
    }
  ): Promise<boolean> => {
    setMenuItems((prev) =>
      prev.map((m) =>
        m.id === menuId
          ? {
              ...m,
              name: updates.name,
              price: updates.price,
              description: updates.description,
              category: updates.category,
              imageUrl: updates.imageUrl || m.imageUrl,
            }
          : m
      )
    );

    setCart((prev) =>
      prev.map((ci) =>
        ci.menuItem.id === menuId
          ? {
              ...ci,
              menuItem: {
                ...ci.menuItem,
                name: updates.name,
                price: updates.price,
                description: updates.description,
                category: updates.category,
                imageUrl: updates.imageUrl || ci.menuItem.imageUrl,
              },
            }
          : ci
      )
    );

    if (!supabase) return true;

    const dbPayload: {
      name: string;
      price: number;
      description: string;
      category: 'makanan' | 'minuman' | 'snack';
      image_url?: string;
    } = {
      name: updates.name,
      price: updates.price,
      description: updates.description,
      category: updates.category,
    };
    if (updates.imageUrl) {
      dbPayload.image_url = updates.imageUrl;
    }

    const { error } = await supabase
      .from('menus')
      .update(dbPayload)
      .eq('id', menuId);

    if (!error) {
      scheduleCloudSync();
      return true;
    }
    return false;
  };

  const addMenuItem = async (params: {
    tenantId: string;
    tenantName: string;
    name: string;
    price: number;
    description: string;
    category: 'makanan' | 'minuman' | 'snack';
    imageUrl: string;
  }): Promise<{ ok: boolean; item?: MenuItem; error?: string }> => {
    const cleanName = params.name.trim();
    const cleanDesc = params.description.trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20);
    const id = `m-${params.tenantId.replace(/^t-/, '')}-${slug || 'menu'}-${Date.now().toString(36)}`;

    const newItem: MenuItem = {
      id,
      tenantId: params.tenantId,
      tenantName: params.tenantName,
      name: cleanName,
      description: cleanDesc || `Menu ${cleanName} dari ${params.tenantName}.`,
      price: params.price,
      category: params.category,
      imageUrl: params.imageUrl,
      isPopular: false,
      isAvailable: true,
    };

    setMenuItems((prev) => [...prev, newItem]);

    if (!supabase) {
      return { ok: true, item: newItem };
    }

    const { error } = await supabase.from('menus').insert({
      id: newItem.id,
      tenant_id: newItem.tenantId,
      name: newItem.name,
      description: newItem.description,
      price: newItem.price,
      category: newItem.category,
      image_url: newItem.imageUrl,
      is_popular: false,
      is_available: true,
      spicy_level: 0,
    });

    if (error) {
      setMenuItems((prev) => prev.filter((item) => item.id !== newItem.id));
      return { ok: false, error: error.message };
    }

    scheduleCloudSync();
    return { ok: true, item: newItem };
  };

  const addMenuReview = (params: {
    menuId: string;
    tenantId: string;
    orderId: string;
    rating: number;
    comment: string;
  }): { ok: boolean; review?: MenuReview; message?: string } => {
    const normalizedCode = params.orderId.trim().toUpperCase();
    const matchedOrder = orders.find(
      (ord) => ord.id.toUpperCase() === normalizedCode
    );

    if (!matchedOrder) {
      return {
        ok: false,
        message: 'Kode pesanan tidak ditemukan. Pastikan Anda sudah memesan terlebih dahulu.',
      };
    }

    if (matchedOrder.paymentStatus !== 'lunas') {
      return {
        ok: false,
        message: 'Hanya pesanan yang sudah berstatus LUNAS yang dapat memberikan ulasan.',
      };
    }

    const subOrder = matchedOrder.tenantOrders.find(
      (to) => to.tenantId === params.tenantId && to.status !== 'dibatalkan'
    );
    if (!subOrder) {
      return {
        ok: false,
        message: 'Kode pesanan ini tidak memuat pembelian dari stan tersebut.',
      };
    }

    if (
      params.menuId !== '__store__' &&
      !subOrder.items.some((it) => it.menuId === params.menuId)
    ) {
      return {
        ok: false,
        message: 'Kode pesanan ini tidak memuat pembelian menu yang dipilih.',
      };
    }

    const alreadyReviewed = reviews.some(
      (r) =>
        r.verifiedOrderId?.toUpperCase() === matchedOrder.id.toUpperCase() &&
        r.menuId === params.menuId &&
        r.tenantId === params.tenantId
    );
    if (alreadyReviewed) {
      return {
        ok: false,
        message: 'Struk pesanan ini sudah digunakan untuk mengulas menu/toko tersebut.',
      };
    }

    const cleanComment = params.comment.trim();
    const sentiment = classifyReviewSentiment(params.rating, cleanComment);
    const newReview: MenuReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuId: params.menuId,
      tenantId: params.tenantId,
      customerName: matchedOrder.customerName.trim() || 'Mahasiswa',
      verifiedOrderId: matchedOrder.id,
      rating: params.rating,
      comment: cleanComment,
      sentiment,
      createdAt: 'Baru saja',
    };

    const nextReviewsList = [newReview, ...reviews];
    setReviews(nextReviewsList);
    try {
      localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(nextReviewsList));
    } catch {
      // Fallback
    }

    const tenantReviewsAfter = nextReviewsList.filter(
      (r) => r.tenantId === params.tenantId
    );
    const nextTenantAvg = Number(
      (
        tenantReviewsAfter.reduce((sum, r) => sum + r.rating, 0) /
        Math.max(1, tenantReviewsAfter.length)
      ).toFixed(1)
    );

    if (supabase) {
      Promise.all([
        supabase.from('reviews').insert({
          id: newReview.id,
          menu_id: newReview.menuId,
          tenant_id: newReview.tenantId,
          verified_order_id: matchedOrder.id,
          customer_name: newReview.customerName,
          rating: newReview.rating,
          comment: newReview.comment,
          sentiment: newReview.sentiment,
        }),
        supabase
          .from('tenants')
          .update({ rating: nextTenantAvg })
          .eq('id', params.tenantId),
      ]).then(() => scheduleCloudSync());
    }

    return { ok: true, review: newReview };
  };

  const deleteReview = async (
    reviewId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return { ok: false, error: 'Ulasan tidak ditemukan.' };

    const previousReviews = reviews;
    const nextReviewsList = reviews.filter((r) => r.id !== reviewId);
    setReviews(nextReviewsList);
    try {
      localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(nextReviewsList));
    } catch {
      // Fallback
    }

    if (!supabase) return { ok: true };

    const tenantReviewsAfter = nextReviewsList.filter(
      (r) => r.tenantId === target.tenantId
    );
    const nextTenantAvg =
      tenantReviewsAfter.length > 0
        ? Number(
            (
              tenantReviewsAfter.reduce((sum, r) => sum + r.rating, 0) /
              tenantReviewsAfter.length
            ).toFixed(1)
          )
        : 4.8;

    let deletedInDb = false;
    const { data: rpcData, error: rpcError } = await supabase.rpc('admin_delete_review', {
      p_review_id: reviewId,
    });
    if (!rpcError) {
      const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      if (row?.ok) {
        deletedInDb = true;
      }
    }

    if (!deletedInDb) {
      const { data: delRows, error: delErr } = await supabase
        .from('reviews')
        .delete()
        .eq('id', reviewId)
        .select('id');
      if (!delErr && Array.isArray(delRows) && delRows.length > 0) {
        deletedInDb = true;
      }
    }

    if (!deletedInDb) {
      setReviews(previousReviews);
      try {
        localStorage.setItem(STORAGE_KEY_REVIEWS, JSON.stringify(previousReviews));
      } catch {
        // Fallback
      }
      return {
        ok: false,
        error:
          'Ulasan gagal dihapus di database. Jalankan SQL fungsi admin_delete_review / policy DELETE reviews di Supabase SQL Editor.',
      };
    }

    await supabase
      .from('tenants')
      .update({ rating: nextTenantAvg })
      .eq('id', target.tenantId);

    scheduleCloudSync();
    return { ok: true };
  };

  const addToCart = (item: MenuItem, notes: string = '') => {
    if (!isMenuAvailable(item.id, item.tenantId)) return;
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (ci) => ci.menuItem.id === item.id && (ci.notes || '') === notes
      );
      if (existingIndex > -1) {
        return prev.map((ci, idx) =>
          idx === existingIndex ? { ...ci, quantity: ci.quantity + 1 } : ci
        );
      }
      return [...prev, { menuItem: item, quantity: 1, notes }];
    });
  };

  const updateQuantity = (itemId: string, delta: number) => {
    setCart((prev) => {
      return prev
        .map((ci) => {
          if (ci.menuItem.id === itemId) {
            const nextQty = ci.quantity + delta;
            return nextQty > 0 ? { ...ci, quantity: nextQty } : null;
          }
          return ci;
        })
        .filter((ci): ci is CartItem => ci !== null);
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => prev.filter((ci) => ci.menuItem.id !== itemId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  const totalPrice = cart.reduce(
    (acc, item) => acc + item.menuItem.price * item.quantity,
    0
  );

  const tenantGroups: TenantGroup[] = React.useMemo(() => {
    const map = new Map<string, TenantGroup>();

    cart.forEach((item) => {
      const { tenantId, tenantName, price } = item.menuItem;
      if (!map.has(tenantId)) {
        map.set(tenantId, {
          tenantId,
          tenantName,
          items: [],
          subtotal: 0,
        });
      }
      const group = map.get(tenantId)!;
      group.items.push(item);
      group.subtotal += price * item.quantity;
    });

    return Array.from(map.values());
  }, [cart]);

  const setBluFeePercent = useCallback((pct: number) => {
    if (![5, 10, 15].includes(pct)) return;
    setBluFeePercentState(pct);
    try {
      localStorage.setItem(STORAGE_KEY_BLU_FEE, String(pct));
    } catch {
      // Fallback
    }

    if (supabase) {
      supabase
        .from('app_settings')
        .upsert(
          {
            key: 'blu_fee_percent',
            value: String(pct),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
        .then(({ error }) => {
          if (!error) scheduleCloudSync();
        });
    }
  }, [scheduleCloudSync]);

  const persistOrderToSupabase = async (orderToSave: Order) => {
    if (!supabase) return;
    try {
      const basePayload = {
        id: orderToSave.id,
        customer_name: orderToSave.customerName,
        table_number: orderToSave.tableNumber,
        order_type: orderToSave.orderType,
        payment_method: orderToSave.paymentMethod,
        payment_status: orderToSave.paymentStatus,
        overall_status: orderToSave.overallStatus,
        total_amount: orderToSave.totalAmount,
      };
      const extendedPayload =
        orderToSave.verifiedBy || orderToSave.verifiedAtTimestamp
          ? {
              ...basePayload,
              verified_by: orderToSave.verifiedBy || null,
              verified_role: orderToSave.verifiedRole || null,
              verified_at: orderToSave.verifiedAtTimestamp
                ? new Date(orderToSave.verifiedAtTimestamp).toISOString()
                : null,
            }
          : basePayload;

      let { error: orderErr } = await supabase.from('orders').insert(extendedPayload);
      if (orderErr && extendedPayload !== basePayload) {
        const retryRes = await supabase.from('orders').insert(basePayload);
        orderErr = retryRes.error;
      }
      if (orderErr) return;

      for (const sub of orderToSave.tenantOrders) {
        const { data: subRow, error: subErr } = await supabase
          .from('tenant_orders')
          .insert({
            order_id: orderToSave.id,
            tenant_id: sub.tenantId,
            tenant_name: sub.tenantName,
            queue_number: sub.queueNumber,
            status: sub.status,
            subtotal: sub.subtotal,
          })
          .select('id')
          .single();

        if (subErr || !subRow) continue;

        const itemsPayload = sub.items.map((it) => ({
          tenant_order_id: subRow.id,
          menu_id: it.menuId,
          menu_name: it.menuName,
          price: it.price,
          quantity: it.quantity,
          notes: it.notes || null,
        }));

        await supabase.from('order_items').insert(itemsPayload);
      }

      fetchCloudData();
    } catch {
      // Keep optimistic local state if offline
    }
  };

  const createOrder = (paymentMethod: 'qris' | 'tunai_kasir'): Order => {
    const now = new Date();
    const orderNumber = Math.floor(1000 + Math.random() * 9000);
    const orderId = `SBC-${now.getFullYear()}${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${orderNumber}`;

    const resolvedTableLabel =
      orderType === 'dine-in' ? `Meja ${tableNumber || '01'}` : 'Bungkus';

    const tenantOrders: TenantSubOrder[] = tenantGroups.map((group) => ({
      tenantId: group.tenantId,
      tenantName: group.tenantName,
      queueNumber: resolvedTableLabel,
      status: 'antri',
      subtotal: group.subtotal,
      items: group.items.map((it) => ({
        menuId: it.menuItem.id,
        menuName: it.menuItem.name,
        tenantId: it.menuItem.tenantId,
        tenantName: it.menuItem.tenantName,
        price: it.menuItem.price,
        quantity: it.quantity,
        notes: it.notes,
      })),
    }));

    const newOrder: Order = {
      id: orderId,
      customerName: customerName.trim() || 'Mahasiswa',
      tableNumber: orderType === 'dine-in' ? (tableNumber || '01') : 'Takeaway',
      orderType,
      paymentMethod,
      paymentStatus: 'menunggu_pembayaran',
      overallStatus: 'diproses',
      createdAt: now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAtTimestamp: now.getTime(),
      totalAmount: totalPrice,
      tenantOrders,
    };

    setOrders((prev) => {
      const updated = [newOrder, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    setActiveOrder(newOrder);
    clearCart();
    persistOrderToSupabase(newOrder);
    return newOrder;
  };

  const createWalkInOrder = (params: {
    customerName: string;
    tableNumber: string;
    orderType: 'dine-in' | 'takeaway';
    paymentMethod: 'qris' | 'tunai_kasir';
    items: CartItem[];
    verifiedBy?: string;
    verifiedRole?: string;
  }): Order => {
    const now = new Date();
    const orderNumber = Math.floor(1000 + Math.random() * 9000);
    const orderId = `SBC-${now.getFullYear()}${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${orderNumber}`;

    const groupedMap = new Map<string, TenantGroup>();
    params.items.forEach((ci) => {
      const { tenantId, tenantName, price } = ci.menuItem;
      if (!groupedMap.has(tenantId)) {
        groupedMap.set(tenantId, { tenantId, tenantName, items: [], subtotal: 0 });
      }
      const g = groupedMap.get(tenantId)!;
      g.items.push(ci);
      g.subtotal += price * ci.quantity;
    });

    const resolvedTableLabel =
      params.orderType === 'dine-in' ? `Meja ${params.tableNumber || '01'}` : 'Bungkus';

    const groups = Array.from(groupedMap.values());
    const tenantOrders: TenantSubOrder[] = groups.map((group) => ({
      tenantId: group.tenantId,
      tenantName: group.tenantName,
      queueNumber: resolvedTableLabel,
      status: 'antri',
      subtotal: group.subtotal,
      items: group.items.map((it) => ({
        menuId: it.menuItem.id,
        menuName: it.menuItem.name,
        tenantId: it.menuItem.tenantId,
        tenantName: it.menuItem.tenantName,
        price: it.menuItem.price,
        quantity: it.quantity,
        notes: it.notes,
      })),
    }));

    const grandTotal = params.items.reduce(
      (sum, it) => sum + it.menuItem.price * it.quantity,
      0
    );

    const newOrder: Order = {
      id: orderId,
      customerName: params.customerName.trim() || 'Tamu Loket',
      tableNumber:
        params.orderType === 'dine-in' ? params.tableNumber || '01' : 'Takeaway',
      orderType: params.orderType,
      paymentMethod: params.paymentMethod,
      paymentStatus: 'lunas',
      overallStatus: 'diproses',
      verifiedBy: params.verifiedBy || 'Kasir Loket SBC',
      verifiedRole: params.verifiedRole || 'Kasir Sentral BLU',
      verifiedAt: now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      verifiedAtTimestamp: now.getTime(),
      createdAt: now.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      createdAtTimestamp: now.getTime(),
      totalAmount: grandTotal,
      tenantOrders,
    };

    setOrders((prev) => {
      const updated = [newOrder, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    persistOrderToSupabase(newOrder);
    return newOrder;
  };

  const updateTenantOrderStatus = (
    orderId: string,
    tenantId: string,
    status: 'antri' | 'dimasak' | 'siap' | 'selesai'
  ) => {
    let computedOverallStatus: 'selesai' | 'siap_ambil' | 'diproses' = 'diproses';

    setOrders((prev) => {
      const updated = prev.map((ord) => {
        if (ord.id !== orderId) return ord;

        const updatedTenantOrders = ord.tenantOrders.map((to) => {
          if (to.tenantId === tenantId) {
            return { ...to, status };
          }
          return to;
        });

        const allFinished = updatedTenantOrders.every((to) => to.status === 'selesai');
        const anyReady = updatedTenantOrders.some((to) => to.status === 'siap');
        computedOverallStatus = allFinished
          ? 'selesai'
          : anyReady
            ? 'siap_ambil'
            : 'diproses';

        return {
          ...ord,
          tenantOrders: updatedTenantOrders,
          overallStatus: computedOverallStatus,
        };
      });

      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }

      return updated;
    });

    if (supabase) {
      Promise.all([
        supabase
          .from('tenant_orders')
          .update({ status })
          .eq('order_id', orderId)
          .eq('tenant_id', tenantId),
        supabase
          .from('orders')
          .update({ overall_status: computedOverallStatus })
          .eq('id', orderId),
      ]).then(() => scheduleCloudSync());
    }
  };

  const confirmOrderPayment = (
    orderId: string,
    verifier?: { verifiedBy?: string; verifiedRole?: string }
  ) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const formattedTime = now.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const matchedOrder = orders.find((o) => o.id === orderId);
    const resolvedVerifiedBy =
      verifier?.verifiedBy?.trim() ||
      (matchedOrder?.paymentMethod === 'qris' ? 'Otomatis Sistem QRIS' : 'Kasir Loket SBC');
    const resolvedVerifiedRole =
      verifier?.verifiedRole?.trim() ||
      (matchedOrder?.paymentMethod === 'qris' ? 'QRIS Sentral' : 'Kasir Sentral BLU');

    setOrders((prev) => {
      const updated = prev.map((ord) =>
        ord.id === orderId
          ? {
              ...ord,
              paymentStatus: 'lunas' as const,
              verifiedBy: verifier?.verifiedBy?.trim() || (ord.paymentMethod === 'qris' ? 'Otomatis Sistem QRIS' : 'Kasir Loket SBC'),
              verifiedRole: verifier?.verifiedRole?.trim() || (ord.paymentMethod === 'qris' ? 'QRIS Sentral' : 'Kasir Sentral BLU'),
              verifiedAt: formattedTime,
              verifiedAtTimestamp: now.getTime(),
            }
          : ord
      );
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });

    setActiveOrder((prevActive) =>
      prevActive && prevActive.id === orderId
        ? {
            ...prevActive,
            paymentStatus: 'lunas',
            verifiedBy: resolvedVerifiedBy,
            verifiedRole: resolvedVerifiedRole,
            verifiedAt: formattedTime,
            verifiedAtTimestamp: now.getTime(),
          }
        : prevActive
    );

    const sb = supabase;
    if (sb) {
      sb
        .from('orders')
        .update({
          payment_status: 'lunas',
          verified_by: resolvedVerifiedBy,
          verified_role: resolvedVerifiedRole,
          verified_at: nowIso,
        })
        .eq('id', orderId)
        .then(async ({ error }) => {
          if (error) {
            await sb
              .from('orders')
              .update({ payment_status: 'lunas' })
              .eq('id', orderId);
          }
          scheduleCloudSync();
        });
    }
  };

  const cancelOrder = useCallback(
    (orderId: string, reason: 'manual' | 'expired' = 'manual') => {
      let cancelledSnapshot: Order | null = null;

      setOrders((prev) => {
        const updated = prev.map((ord) => {
          if (ord.id !== orderId || ord.paymentStatus === 'lunas') return ord;
          const nextOrd: Order = {
            ...ord,
            paymentStatus: 'dibatalkan',
            overallStatus: 'dibatalkan',
            cancelReason: reason,
            tenantOrders: ord.tenantOrders.map((to) => ({
              ...to,
              status: 'dibatalkan',
            })),
          };
          cancelledSnapshot = nextOrd;
          return nextOrd;
        });

        try {
          localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
          if (cancelledSnapshot) {
            const rawArch = localStorage.getItem(STORAGE_KEY_CANCELLED_ARCHIVE);
            const archList = rawArch ? (JSON.parse(rawArch) as Order[]) : [];
            const filtered = archList.filter((o) => o.id !== orderId);
            localStorage.setItem(
              STORAGE_KEY_CANCELLED_ARCHIVE,
              JSON.stringify([cancelledSnapshot, ...filtered].slice(0, 30))
            );
          }
        } catch {
          // Fallback
        }
        return updated;
      });

      setActiveOrder((prevActive) => {
        if (!prevActive || prevActive.id !== orderId || prevActive.paymentStatus === 'lunas') {
          return prevActive;
        }
        return {
          ...prevActive,
          paymentStatus: 'dibatalkan',
          overallStatus: 'dibatalkan',
          cancelReason: reason,
          tenantOrders: prevActive.tenantOrders.map((to) => ({
            ...to,
            status: 'dibatalkan',
          })),
        };
      });

      if (supabase) {
        (async () => {
          try {
            const { error: orderUpdateErr } = await supabase
              .from('orders')
              .update({
                payment_status: 'dibatalkan',
                overall_status: 'dibatalkan',
              })
              .eq('id', orderId)
              .eq('payment_status', 'menunggu_pembayaran');

            if (orderUpdateErr) {
              // Fallback if DB CHECK constraint does not yet allow 'dibatalkan'
              await supabase
                .from('orders')
                .delete()
                .eq('id', orderId)
                .eq('payment_status', 'menunggu_pembayaran');
            } else {
              await supabase
                .from('tenant_orders')
                .update({ status: 'dibatalkan' })
                .eq('order_id', orderId);
            }
          } finally {
            scheduleCloudSync();
          }
        })();
      }
    },
    [scheduleCloudSync]
  );

  // Automatic payment deadline watcher (QRIS: 10 mins, Cash Cashier: 15 mins)
  useEffect(() => {
    const pendingList = orders.filter((o) => o.paymentStatus === 'menunggu_pembayaran');
    if (pendingList.length === 0) return;

    const checkExpired = () => {
      const now = Date.now();
      pendingList.forEach((ord) => {
        if (now >= getOrderDeadlineMs(ord)) {
          cancelOrder(ord.id, 'expired');
        }
      });
    };

    checkExpired();
    const timer = setInterval(checkExpired, 2000);
    return () => clearInterval(timer);
  }, [orders, cancelOrder]);

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        customerName,
        setCustomerName,
        tableNumber,
        setTableNumber: handleSetTable,
        orderType,
        setOrderType: handleSetOrderType,
        totalItems,
        totalPrice,
        tenantGroups,
        orders,
        createOrder,
        createWalkInOrder,
        activeOrder,
        setActiveOrder,
        showTableModal,
        setShowTableModal,
        updateTenantOrderStatus,
        confirmOrderPayment,
        cancelOrder,
        bluFeePercent,
        setBluFeePercent,
        closedTenants,
        soldOutMenuIds,
        tenants,
        menuItems,
        reviews,
        addMenuReview,
        deleteReview,
        toggleTenantOpen,
        setTenantOperatingHours,
        getTenantOperatingHours,
        toggleMenuAvailability,
        resetTenantStock,
        updateMenuDetails,
        addMenuItem,
        isTenantOpen,
        isMenuAvailable,
        refreshCloudData: fetchCloudData,
        syncStatus,
        isOrdersReady,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
}
