export type Category = 'Ropa' | 'Calzado' | 'Accesorio';

export type AppTab = 'vender' | 'catalogo' | 'inventario' | 'clientes' | 'reportes';

export type PaymentMethod = 'efectivo' | 'tarjeta';

export type MovementType = 'entrada' | 'salida' | 'ajuste';

export interface ProductVariant {
  id: string; // Equals sku (PK in variante)
  productId?: string | number;
  sku: string;
  name: string;
  category: Category;
  size: string;
  color: string;
  price: number;
  stock: number;
  minStock: number;
}

export interface Client {
  id: string; // String representation of id_cliente
  name: string;
  phone: string;
  email?: string;
  isFrequent: boolean;
  points: number;
  createdAt: string;
}

export interface CartItem {
  variantId: string; // sku
  sku: string;
  name: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
}

export interface SaleItem {
  variantId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Sale {
  id: string; // String representation of id_venta
  folio: string;
  createdAt: string;
  clientId: string | null;
  clientName: string;
  clientIsFrequent: boolean;
  items: SaleItem[];
  subtotal: number;
  discountPercent: number;
  discountAmount: number;
  total: number;
  paymentMethod: PaymentMethod;
  cashReceived?: number;
  change?: number;
  cardAuthRef?: string;
  pointsEarned: number;
}

export interface InventoryMovement {
  id: string;
  createdAt: string;
  type: MovementType;
  variantId: string;
  sku: string;
  productName: string;
  quantityDelta: number;
  previousStock?: number;
  newStock?: number;
  note: string;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}
