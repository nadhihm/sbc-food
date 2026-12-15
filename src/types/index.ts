export interface Tenant {
  id: string;
  name: string;
  category: string;
  location: string;
  rating: number;
  isOpen: boolean;
  avatar: string;
}

export interface MenuItem {
  id: string;
  tenantId: string;
  tenantName: string;
  name: string;
  description: string;
  price: number;
  category: 'makanan' | 'minuman' | 'snack';
  imageUrl: string;
  isPopular?: boolean;
  isAvailable: boolean;
  spicyLevel?: number;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes?: string;
}

export interface OrderItem {
  menuId: string;
  menuName: string;
  tenantId: string;
  tenantName: string;
  price: number;
  quantity: number;
  notes?: string;
}

export interface TenantSubOrder {
  tenantId: string;
  tenantName: string;
  queueNumber: string;
  status: 'antri' | 'dimasak' | 'siap' | 'selesai' | 'dibatalkan';
  items: OrderItem[];
  subtotal: number;
}

export interface Order {
  id: string;
  customerName: string;
  tableNumber: string;
  orderType: 'dine-in' | 'takeaway';
  paymentMethod: 'qris' | 'tunai_kasir';
  paymentStatus: 'menunggu_pembayaran' | 'lunas' | 'dibatalkan';
  overallStatus: 'diproses' | 'siap_ambil' | 'selesai' | 'dibatalkan';
  createdAt: string;
  createdAtTimestamp?: number;
  cancelReason?: 'manual' | 'expired';
  verifiedBy?: string;
  verifiedRole?: string;
  verifiedAt?: string;
  verifiedAtTimestamp?: number;
  totalAmount: number;
  tenantOrders: TenantSubOrder[];
}

export interface MenuReview {
  id: string;
  menuId: string;
  tenantId: string;
  customerName: string;
  verifiedOrderId?: string;
  rating: number;
  comment: string;
  sentiment: 'positive' | 'negative';
  createdAt: string;
}
