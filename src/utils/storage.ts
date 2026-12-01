import { Client, InventoryMovement, ProductVariant, Sale } from '../types';

export const STORAGE_KEYS = {
  PRODUCTS: 'modafacil_products_v1',
  CLIENTS: 'modafacil_clients_v1',
  SALES: 'modafacil_sales_v1',
  MOVEMENTS: 'modafacil_movements_v1',
  NEXT_FOLIO: 'modafacil_next_folio_v1',
  WELCOME_SEEN: 'modafacil_welcome_seen_v1',
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch (error) {
    console.error(`Error al leer localStorage (${key}):`, error);
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Error al guardar en localStorage (${key}):`, error);
    return false;
  }
}

export function getInitialProducts(): ProductVariant[] {
  return [
    {
      id: 'var_001',
      sku: 'MF-001',
      name: 'Blusa de lino',
      category: 'Ropa',
      size: 'M',
      color: 'Rosa',
      price: 249.5,
      stock: 4,
      minStock: 5,
    },
    {
      id: 'var_002',
      sku: 'MF-002',
      name: 'Tenis urbanos',
      category: 'Calzado',
      size: '26',
      color: 'Negro',
      price: 350.0,
      stock: 8,
      minStock: 3,
    },
    {
      id: 'var_003',
      sku: 'MF-003',
      name: 'Cinturón de piel',
      category: 'Accesorio',
      size: 'Única',
      color: 'Café',
      price: 120.0,
      stock: 2,
      minStock: 5,
    },
    {
      id: 'var_004',
      sku: 'MF-004',
      name: 'Vestido floral midi',
      category: 'Ropa',
      size: 'S',
      color: 'Coral',
      price: 489.0,
      stock: 6,
      minStock: 3,
    },
    {
      id: 'var_005',
      sku: 'MF-005',
      name: 'Jeans tiro alto',
      category: 'Ropa',
      size: 'M',
      color: 'Azul mezclilla',
      price: 599.0,
      stock: 10,
      minStock: 4,
    },
    {
      id: 'var_006',
      sku: 'MF-006',
      name: 'Sudadera oversize',
      category: 'Ropa',
      size: 'L',
      color: 'Morado',
      price: 420.0,
      stock: 3,
      minStock: 4,
    },
    {
      id: 'var_007',
      sku: 'MF-007',
      name: 'Sandalias plataforma',
      category: 'Calzado',
      size: '24',
      color: 'Beige',
      price: 395.0,
      stock: 7,
      minStock: 3,
    },
    {
      id: 'var_008',
      sku: 'MF-008',
      name: 'Botines gamuza',
      category: 'Calzado',
      size: '25',
      color: 'Camel',
      price: 780.0,
      stock: 5,
      minStock: 2,
    },
    {
      id: 'var_009',
      sku: 'MF-009',
      name: 'Zapatillas deportivas',
      category: 'Calzado',
      size: '27',
      color: 'Blanco',
      price: 650.0,
      stock: 9,
      minStock: 3,
    },
    {
      id: 'var_010',
      sku: 'MF-010',
      name: 'Bolsa tote acolchada',
      category: 'Accesorio',
      size: 'Única',
      color: 'Fucsia',
      price: 340.0,
      stock: 6,
      minStock: 3,
    },
    {
      id: 'var_011',
      sku: 'MF-011',
      name: 'Lentes de sol cat-eye',
      category: 'Accesorio',
      size: 'Única',
      color: 'Negro',
      price: 185.0,
      stock: 12,
      minStock: 4,
    },
    {
      id: 'var_012',
      sku: 'MF-012',
      name: 'Mascada de seda',
      category: 'Accesorio',
      size: 'Única',
      color: 'Turquesa',
      price: 145.0,
      stock: 1,
      minStock: 4,
    },
  ];
}

function daysAgoIso(daysAgo: number, hour = 13, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function getInitialClients(): Client[] {
  return [
    {
      id: 'cli_001',
      name: 'Sofía Ramírez',
      phone: '55 1234 5678',
      email: 'sofia.ramirez@correo.mx',
      isFrequent: true,
      points: 42,
      createdAt: daysAgoIso(20, 11, 0),
    },
    {
      id: 'cli_002',
      name: 'Carlos Mendoza',
      phone: '55 8765 4321',
      email: 'carlos.mendoza@correo.mx',
      isFrequent: false,
      points: 0,
      createdAt: daysAgoIso(14, 16, 30),
    },
    {
      id: 'cli_003',
      name: 'Valeria Torres',
      phone: '33 2468 1357',
      email: '',
      isFrequent: true,
      points: 18,
      createdAt: daysAgoIso(8, 12, 10),
    },
  ];
}

export function getInitialSales(): Sale[] {
  return [
    {
      id: 'sale_001',
      folio: 'MF-0001',
      createdAt: daysAgoIso(5, 12, 20),
      clientId: 'cli_001',
      clientName: 'Sofía Ramírez',
      clientIsFrequent: true,
      items: [
        {
          variantId: 'var_005',
          sku: 'MF-005',
          name: 'Jeans tiro alto',
          size: 'M',
          color: 'Azul mezclilla',
          unitPrice: 599.0,
          quantity: 1,
          subtotal: 599.0,
        },
        {
          variantId: 'var_001',
          sku: 'MF-001',
          name: 'Blusa de lino',
          size: 'M',
          color: 'Rosa',
          unitPrice: 249.5,
          quantity: 1,
          subtotal: 249.5,
        },
      ],
      subtotal: 848.5,
      discountPercent: 10,
      discountAmount: 84.85,
      total: 763.65,
      paymentMethod: 'tarjeta',
      cardAuthRef: 'AUT-894210',
      pointsEarned: 7,
    },
    {
      id: 'sale_002',
      folio: 'MF-0002',
      createdAt: daysAgoIso(3, 17, 45),
      clientId: null,
      clientName: 'Cliente general',
      clientIsFrequent: false,
      items: [
        {
          variantId: 'var_002',
          sku: 'MF-002',
          name: 'Tenis urbanos',
          size: '26',
          color: 'Negro',
          unitPrice: 350.0,
          quantity: 2,
          subtotal: 700.0,
        },
      ],
      subtotal: 700.0,
      discountPercent: 0,
      discountAmount: 0,
      total: 700.0,
      paymentMethod: 'efectivo',
      cashReceived: 1000.0,
      change: 300.0,
      pointsEarned: 0,
    },
    {
      id: 'sale_003',
      folio: 'MF-0003',
      createdAt: daysAgoIso(1, 15, 10),
      clientId: 'cli_003',
      clientName: 'Valeria Torres',
      clientIsFrequent: true,
      items: [
        {
          variantId: 'var_008',
          sku: 'MF-008',
          name: 'Botines gamuza',
          size: '25',
          color: 'Camel',
          unitPrice: 780.0,
          quantity: 1,
          subtotal: 780.0,
        },
        {
          variantId: 'var_010',
          sku: 'MF-010',
          name: 'Bolsa tote acolchada',
          size: 'Única',
          color: 'Fucsia',
          unitPrice: 340.0,
          quantity: 1,
          subtotal: 340.0,
        },
      ],
      subtotal: 1120.0,
      discountPercent: 10,
      discountAmount: 112.0,
      total: 1008.0,
      paymentMethod: 'tarjeta',
      cardAuthRef: 'AUT-331045',
      pointsEarned: 10,
    },
    {
      id: 'sale_004',
      folio: 'MF-0004',
      createdAt: daysAgoIso(0, 10, 35),
      clientId: 'cli_002',
      clientName: 'Carlos Mendoza',
      clientIsFrequent: false,
      items: [
        {
          variantId: 'var_009',
          sku: 'MF-009',
          name: 'Zapatillas deportivas',
          size: '27',
          color: 'Blanco',
          unitPrice: 650.0,
          quantity: 1,
          subtotal: 650.0,
        },
        {
          variantId: 'var_003',
          sku: 'MF-003',
          name: 'Cinturón de piel',
          size: 'Única',
          color: 'Café',
          unitPrice: 120.0,
          quantity: 1,
          subtotal: 120.0,
        },
      ],
      subtotal: 770.0,
      discountPercent: 0,
      discountAmount: 0,
      total: 770.0,
      paymentMethod: 'efectivo',
      cashReceived: 800.0,
      change: 30.0,
      pointsEarned: 0,
    },
  ];
}

export function getInitialMovements(): InventoryMovement[] {
  return [
    {
      id: 'mov_001',
      createdAt: daysAgoIso(6, 9, 30),
      type: 'entrada',
      variantId: 'var_005',
      sku: 'MF-005',
      productName: 'Jeans tiro alto',
      quantityDelta: 11,
      previousStock: 0,
      newStock: 11,
      note: 'Proveedor: Textil Guadalajara',
    },
    {
      id: 'mov_002',
      createdAt: daysAgoIso(5, 12, 20),
      type: 'salida',
      variantId: 'var_005',
      sku: 'MF-005',
      productName: 'Jeans tiro alto',
      quantityDelta: -1,
      previousStock: 11,
      newStock: 10,
      note: 'Venta MF-0001',
    },
    {
      id: 'mov_003',
      createdAt: daysAgoIso(3, 17, 45),
      type: 'salida',
      variantId: 'var_002',
      sku: 'MF-002',
      productName: 'Tenis urbanos',
      quantityDelta: -2,
      previousStock: 10,
      newStock: 8,
      note: 'Venta MF-0002',
    },
    {
      id: 'mov_004',
      createdAt: daysAgoIso(2, 14, 0),
      type: 'ajuste',
      variantId: 'var_012',
      sku: 'MF-012',
      productName: 'Mascada de seda',
      quantityDelta: -1,
      previousStock: 2,
      newStock: 1,
      note: 'Exhibición en maniquí dañada',
    },
    {
      id: 'mov_005',
      createdAt: daysAgoIso(0, 10, 35),
      type: 'salida',
      variantId: 'var_003',
      sku: 'MF-003',
      productName: 'Cinturón de piel',
      quantityDelta: -1,
      previousStock: 3,
      newStock: 2,
      note: 'Venta MF-0004',
    },
  ];
}

export const INITIAL_NEXT_FOLIO = 5;
