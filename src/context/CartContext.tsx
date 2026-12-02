'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { MenuItem, CartItem, Order, TenantSubOrder } from '@/types';

interface TenantGroup {
  tenantId: string;
  tenantName: string;
  items: CartItem[];
  subtotal: number;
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
  activeOrder: Order | null;
  setActiveOrder: (order: Order | null) => void;
  showTableModal: boolean;
  setShowTableModal: (show: boolean) => void;
  updateTenantOrderStatus: (
    orderId: string,
    tenantId: string,
    status: 'antri' | 'dimasak' | 'siap' | 'selesai'
  ) => void;
  confirmOrderPayment: (orderId: string) => void;
  closedTenants: string[];
  soldOutMenuIds: string[];
  toggleTenantOpen: (tenantId: string) => void;
  toggleMenuAvailability: (menuId: string) => void;
  resetTenantStock: (menuIds: string[]) => void;
  isTenantOpen: (tenantId: string) => boolean;
  isMenuAvailable: (menuId: string, tenantId?: string) => boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const STORAGE_KEY_ORDERS = 'sbc_food_orders_v1';
const STORAGE_KEY_CART = 'sbc_food_cart_v1';
const STORAGE_KEY_TABLE = 'sbc_food_table_v1';
const STORAGE_KEY_TYPE = 'sbc_food_type_v1';
const STORAGE_KEY_CLOSED_TENANTS = 'sbc_food_closed_tenants_v1';
const STORAGE_KEY_SOLD_OUT_MENUS = 'sbc_food_sold_out_menus_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState<string>('Mahasiswa');
  const [tableNumber, setTableNumber] = useState<string>('');
  const [orderType, setOrderType] = useState<'dine-in' | 'takeaway'>('dine-in');
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [showTableModal, setShowTableModal] = useState<boolean>(false);
  const [closedTenants, setClosedTenants] = useState<string[]>([]);
  const [soldOutMenuIds, setSoldOutMenuIds] = useState<string[]>([]);

  const loadFromStorage = useCallback(() => {
    try {
      const savedOrders = localStorage.getItem(STORAGE_KEY_ORDERS);
      if (savedOrders) setOrders(JSON.parse(savedOrders));

      const savedCart = localStorage.getItem(STORAGE_KEY_CART);
      if (savedCart) setCart(JSON.parse(savedCart));

      const savedTable = localStorage.getItem(STORAGE_KEY_TABLE);
      const savedType = localStorage.getItem(STORAGE_KEY_TYPE) as 'dine-in' | 'takeaway' | null;

      if (savedTable) {
        setTableNumber(savedTable);
      }

      if (savedType) {
        setOrderType(savedType);
      }

      const savedClosed = localStorage.getItem(STORAGE_KEY_CLOSED_TENANTS);
      if (savedClosed) setClosedTenants(JSON.parse(savedClosed));

      const savedSoldOut = localStorage.getItem(STORAGE_KEY_SOLD_OUT_MENUS);
      if (savedSoldOut) setSoldOutMenuIds(JSON.parse(savedSoldOut));
    } catch {
      // LocalStorage fallback
    }
  }, []);

  useEffect(() => {
    loadFromStorage();
    const savedTable = localStorage.getItem(STORAGE_KEY_TABLE);
    if (!savedTable) setShowTableModal(true);

    const handleStorageChange = (e: StorageEvent) => {
      if (
        e.key === STORAGE_KEY_ORDERS ||
        e.key === STORAGE_KEY_CART ||
        e.key === STORAGE_KEY_CLOSED_TENANTS ||
        e.key === STORAGE_KEY_SOLD_OUT_MENUS
      ) {
        loadFromStorage();
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [loadFromStorage]);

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
    setClosedTenants((prev) => {
      const updated = prev.includes(tenantId)
        ? prev.filter((id) => id !== tenantId)
        : [...prev, tenantId];
      try {
        localStorage.setItem(STORAGE_KEY_CLOSED_TENANTS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });
  };

  const toggleMenuAvailability = (menuId: string) => {
    setSoldOutMenuIds((prev) => {
      const updated = prev.includes(menuId)
        ? prev.filter((id) => id !== menuId)
        : [...prev, menuId];
      try {
        localStorage.setItem(STORAGE_KEY_SOLD_OUT_MENUS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });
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
  };

  const addToCart = (item: MenuItem, notes: string = '') => {
    if (!isMenuAvailable(item.id, item.tenantId)) return;
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (ci) => ci.menuItem.id === item.id && (ci.notes || '') === notes
      );
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex].quantity += 1;
        return next;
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

  const createOrder = (paymentMethod: 'qris' | 'tunai_kasir'): Order => {
    const now = new Date();
    const orderNumber = Math.floor(1000 + Math.random() * 9000);
    const orderId = `SBC-${now.getFullYear()}${(now.getMonth() + 1)
      .toString()
      .padStart(2, '0')}-${orderNumber}`;

    const tenantPrefixes: Record<string, string> = {
      't-3d': 'A',
      't-pempek': 'B',
      't-jus': 'C',
      't-kopi': 'D',
    };

    const tenantOrders: TenantSubOrder[] = tenantGroups.map((group, index) => {
      const prefix = tenantPrefixes[group.tenantId] || String.fromCharCode(65 + index);
      const existingCount = orders.filter((ord) =>
        ord.tenantOrders.some((to) => to.tenantId === group.tenantId)
      ).length;
      const queueSeq = (existingCount + 1).toString().padStart(2, '0');
      return {
        tenantId: group.tenantId,
        tenantName: group.tenantName,
        queueNumber: `${prefix}-${queueSeq}`,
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
      };
    });

    const newOrder: Order = {
      id: orderId,
      customerName: customerName.trim() || 'Mahasiswa',
      tableNumber: orderType === 'dine-in' ? (tableNumber || '01') : 'Takeaway',
      orderType,
      paymentMethod,
      paymentStatus: paymentMethod === 'qris' ? 'lunas' : 'menunggu_pembayaran',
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
    return newOrder;
  };

  const updateTenantOrderStatus = (
    orderId: string,
    tenantId: string,
    status: 'antri' | 'dimasak' | 'siap' | 'selesai'
  ) => {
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
        const newOverallStatus: 'selesai' | 'siap_ambil' | 'diproses' = allFinished
          ? 'selesai'
          : anyReady
          ? 'siap_ambil'
          : 'diproses';

        return {
          ...ord,
          tenantOrders: updatedTenantOrders,
          overallStatus: newOverallStatus,
        };
      });

      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }

      return updated;
    });
  };

  const confirmOrderPayment = (orderId: string) => {
    setOrders((prev) => {
      const updated = prev.map((ord) =>
        ord.id === orderId ? { ...ord, paymentStatus: 'lunas' as const } : ord
      );
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updated));
      } catch {
        // Fallback
      }
      return updated;
    });
  };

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
        activeOrder,
        setActiveOrder,
        showTableModal,
        setShowTableModal,
        updateTenantOrderStatus,
        confirmOrderPayment,
        closedTenants,
        soldOutMenuIds,
        toggleTenantOpen,
        toggleMenuAvailability,
        resetTenantStock,
        isTenantOpen,
        isMenuAvailable,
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
