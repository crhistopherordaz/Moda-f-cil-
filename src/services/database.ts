import { supabase } from '../lib/supabase';
import {
  CartItem,
  Category,
  Client,
  InventoryMovement,
  MovementType,
  PaymentMethod,
  ProductVariant,
  Sale,
  SaleItem,
} from '../types';
import { calculateDiscount } from '../utils/format';

function getDb() {
  if (!supabase) {
    throw new Error('Falta configurar la base de datos.');
  }
  return supabase;
}

export function formatFolio(idVenta: string | number): string {
  const num = Number(idVenta);
  if (Number.isFinite(num) && String(idVenta).trim() !== '') {
    return `MF-${String(Math.trunc(num)).padStart(4, '0')}`;
  }
  return `MF-${String(idVenta).slice(0, 6).toUpperCase()}`;
}

function normalizeCategory(raw: unknown): Category {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'calzado') return 'Calzado';
  if (s === 'accesorio' || s === 'accesorios') return 'Accesorio';
  return 'Ropa';
}

function normalizeMovementType(raw: unknown): MovementType {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'entrada') return 'entrada';
  if (s === 'salida') return 'salida';
  return 'ajuste';
}

function parseStockTransition(motivo: string): {
  previousStock?: number;
  newStock?: number;
} {
  const match = motivo.match(/(\d+)\s*→\s*(\d+)/);
  if (!match) return {};
  return {
    previousStock: Number(match[1]),
    newStock: Number(match[2]),
  };
}

interface RawProducto {
  id_producto: string | number;
  nombre: string;
  categoria: string;
  id_proveedor: string | number | null;
}

interface RawVariante {
  sku: string;
  id_producto: string | number;
  talla: string;
  color: string;
  precio: number | string;
  stock: number | string;
  stock_minimo: number | string;
}

interface RawCliente {
  id_cliente: string | number;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  frecuente: boolean | null;
  puntos: number | string | null;
  fecha_registro: string | null;
}

interface RawVenta {
  id_venta: string | number;
  fecha_hora: string;
  subtotal: number | string;
  descuento: number | string;
  total: number | string;
  id_cliente: string | number | null;
  id_empleado: string | number | null;
}

interface RawDetalleVenta {
  id_detalle: string | number;
  id_venta: string | number;
  sku: string;
  cantidad: number | string;
  precio_aplicado: number | string;
}

interface RawPago {
  id_pago: string | number;
  id_venta: string | number;
  metodo: string;
  importe: number | string;
  recibido: number | string | null;
  cambio: number | string | null;
  referencia: string | null;
  estado: string | null;
}

interface RawMovimiento {
  id_movimiento: string | number;
  sku: string;
  tipo: string;
  cantidad: number | string;
  motivo: string | null;
  fecha_hora: string;
  id_proveedor: string | number | null;
}

export interface AllAppData {
  products: ProductVariant[];
  clients: Client[];
  sales: Sale[];
  movements: InventoryMovement[];
}

async function getDefaultProveedorId(): Promise<string | number | null> {
  const db = getDb();
  try {
    const { data } = await db
      .from('proveedor')
      .select('id_proveedor')
      .limit(1);
    if (data && data.length > 0) {
      return data[0].id_proveedor;
    }
  } catch {
    // Ignore optional proveedor lookup issues
  }
  return null;
}

async function getOrCreateProveedorByName(name: string): Promise<string | number | null> {
  const db = getDb();
  const cleanName = name.trim();
  if (!cleanName) return null;

  try {
    const { data: existing } = await db
      .from('proveedor')
      .select('id_proveedor, nombre')
      .ilike('nombre', cleanName)
      .limit(1);

    if (existing && existing.length > 0) {
      return existing[0].id_proveedor;
    }

    const { data: inserted, error } = await db
      .from('proveedor')
      .insert({ nombre: cleanName })
      .select('id_proveedor')
      .single();

    if (!error && inserted) {
      return inserted.id_proveedor;
    }
  } catch {
    // Fall back gracefully if proveedor has additional required columns
  }
  return await getDefaultProveedorId();
}

async function getDefaultEmpleadoId(): Promise<string | number | null> {
  const db = getDb();
  try {
    const { data } = await db
      .from('empleado')
      .select('id_empleado')
      .limit(1);
    if (data && data.length > 0) {
      return data[0].id_empleado;
    }
  } catch {
    // Ignore optional empleado lookup issues
  }
  return null;
}

export async function fetchAllAppData(): Promise<AllAppData> {
  const db = getDb();

  const [
    productosRes,
    variantesRes,
    clientesRes,
    ventasRes,
    detallesRes,
    pagosRes,
    movimientosRes,
  ] = await Promise.all([
    db.from('producto').select('*'),
    db.from('variante').select('*').order('sku', { ascending: true }),
    db.from('cliente').select('*').order('fecha_registro', { ascending: false }),
    db.from('venta').select('*').order('fecha_hora', { ascending: false }),
    db.from('detalle_venta').select('*'),
    db.from('pago').select('*'),
    db.from('movimiento_inventario').select('*').order('fecha_hora', { ascending: false }),
  ]);

  if (productosRes.error) throw new Error(`Error al cargar productos: ${productosRes.error.message}`);
  if (variantesRes.error) throw new Error(`Error al cargar variantes: ${variantesRes.error.message}`);
  if (clientesRes.error) throw new Error(`Error al cargar clientes: ${clientesRes.error.message}`);
  if (ventasRes.error) throw new Error(`Error al cargar ventas: ${ventasRes.error.message}`);
  if (detallesRes.error) throw new Error(`Error al cargar detalles de venta: ${detallesRes.error.message}`);
  if (pagosRes.error) throw new Error(`Error al cargar pagos: ${pagosRes.error.message}`);
  if (movimientosRes.error) throw new Error(`Error al cargar movimientos: ${movimientosRes.error.message}`);

  const rawProductos = (productosRes.data ?? []) as RawProducto[];
  const rawVariantes = (variantesRes.data ?? []) as RawVariante[];
  const rawClientes = (clientesRes.data ?? []) as RawCliente[];
  const rawVentas = (ventasRes.data ?? []) as RawVenta[];
  const rawDetalles = (detallesRes.data ?? []) as RawDetalleVenta[];
  const rawPagos = (pagosRes.data ?? []) as RawPago[];
  const rawMovimientos = (movimientosRes.data ?? []) as RawMovimiento[];

  const productById = new Map<string, RawProducto>();
  for (const p of rawProductos) {
    productById.set(String(p.id_producto), p);
  }

  const products: ProductVariant[] = rawVariantes.map((v) => {
    const prod = productById.get(String(v.id_producto));
    return {
      id: v.sku,
      productId: v.id_producto,
      sku: v.sku,
      name: prod?.nombre ?? v.sku,
      category: normalizeCategory(prod?.categoria),
      size: v.talla ?? 'Única',
      color: v.color ?? '',
      price: Number(v.precio ?? 0),
      stock: Number(v.stock ?? 0),
      minStock: Number(v.stock_minimo ?? 0),
    };
  });

  const variantBySku = new Map<string, ProductVariant>();
  for (const v of products) {
    variantBySku.set(v.sku, v);
  }

  const clients: Client[] = rawClientes.map((c) => ({
    id: String(c.id_cliente),
    name: c.nombre,
    phone: c.telefono ?? '',
    email: c.correo ?? '',
    isFrequent: Boolean(c.frecuente),
    points: Number(c.puntos ?? 0),
    createdAt: c.fecha_registro ?? new Date().toISOString(),
  }));

  const clientById = new Map<string, Client>();
  for (const c of clients) {
    clientById.set(c.id, c);
  }

  const detailsBySaleId = new Map<string, RawDetalleVenta[]>();
  for (const d of rawDetalles) {
    const key = String(d.id_venta);
    const list = detailsBySaleId.get(key) ?? [];
    list.push(d);
    detailsBySaleId.set(key, list);
  }

  const paymentBySaleId = new Map<string, RawPago>();
  for (const p of rawPagos) {
    paymentBySaleId.set(String(p.id_venta), p);
  }

  const sales: Sale[] = rawVentas.map((v) => {
    const saleKey = String(v.id_venta);
    const client = v.id_cliente !== null ? clientById.get(String(v.id_cliente)) : undefined;
    const rawItems = detailsBySaleId.get(saleKey) ?? [];
    const payment = paymentBySaleId.get(saleKey);

    const items: SaleItem[] = rawItems.map((d) => {
      const variant = variantBySku.get(d.sku);
      const qty = Number(d.cantidad ?? 0);
      const unitPrice = Number(d.precio_aplicado ?? 0);
      return {
        variantId: d.sku,
        sku: d.sku,
        name: variant?.name ?? d.sku,
        size: variant?.size ?? '-',
        color: variant?.color ?? '-',
        unitPrice,
        quantity: qty,
        subtotal: Math.round(qty * unitPrice * 100) / 100,
      };
    });

    const subtotal = Number(v.subtotal ?? 0);
    const discountAmount = Number(v.descuento ?? 0);
    const total = Number(v.total ?? 0);
    const discountPercent =
      subtotal > 0 ? Math.round((discountAmount / subtotal) * 100) : 0;

    const methodRaw = String(payment?.metodo ?? 'Efectivo').toLowerCase();
    const paymentMethod: PaymentMethod = methodRaw === 'tarjeta' ? 'tarjeta' : 'efectivo';
    const isFrequent = Boolean(client?.isFrequent);

    return {
      id: saleKey,
      folio: formatFolio(v.id_venta),
      createdAt: v.fecha_hora,
      clientId: v.id_cliente !== null ? String(v.id_cliente) : null,
      clientName: client?.name ?? 'Cliente general',
      clientIsFrequent: isFrequent,
      items,
      subtotal,
      discountPercent,
      discountAmount,
      total,
      paymentMethod,
      cashReceived:
        paymentMethod === 'efectivo' && payment?.recibido !== null && payment?.recibido !== undefined
          ? Number(payment.recibido)
          : undefined,
      change:
        paymentMethod === 'efectivo' && payment?.cambio !== null && payment?.cambio !== undefined
          ? Number(payment.cambio)
          : undefined,
      cardAuthRef:
        paymentMethod === 'tarjeta' && payment?.referencia
          ? payment.referencia
          : undefined,
      pointsEarned: isFrequent ? Math.floor(total / 100) : 0,
    };
  });

  const movements: InventoryMovement[] = rawMovimientos.map((m) => {
    const type = normalizeMovementType(m.tipo);
    const rawQty = Number(m.cantidad ?? 0);
    const note = m.motivo ?? '';
    const transition = parseStockTransition(note);
    const variant = variantBySku.get(m.sku);

    let quantityDelta = rawQty;
    if (type === 'entrada') {
      quantityDelta = Math.abs(rawQty);
    } else if (type === 'salida') {
      quantityDelta = -Math.abs(rawQty);
    } else if (
      transition.previousStock !== undefined &&
      transition.newStock !== undefined
    ) {
      quantityDelta = transition.newStock - transition.previousStock;
    }

    return {
      id: String(m.id_movimiento),
      createdAt: m.fecha_hora,
      type,
      variantId: m.sku,
      sku: m.sku,
      productName: variant?.name ?? m.sku,
      quantityDelta,
      previousStock: transition.previousStock,
      newStock: transition.newStock,
      note,
    };
  });

  return { products, clients, sales, movements };
}

function daysAgoIso(daysAgo: number, hour = 13, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const DEMO_VARIANTS: {
  sku: string;
  name: string;
  category: Category;
  size: string;
  color: string;
  price: number;
  stock: number;
  minStock: number;
}[] = [
  { sku: 'MF-001', name: 'Blusa de lino', category: 'Ropa', size: 'M', color: 'Rosa', price: 249.5, stock: 4, minStock: 5 },
  { sku: 'MF-002', name: 'Tenis urbanos', category: 'Calzado', size: '26', color: 'Negro', price: 350.0, stock: 8, minStock: 3 },
  { sku: 'MF-003', name: 'Cinturón de piel', category: 'Accesorio', size: 'Única', color: 'Café', price: 120.0, stock: 2, minStock: 5 },
  { sku: 'MF-004', name: 'Vestido floral midi', category: 'Ropa', size: 'S', color: 'Coral', price: 489.0, stock: 6, minStock: 3 },
  { sku: 'MF-005', name: 'Jeans tiro alto', category: 'Ropa', size: 'M', color: 'Azul mezclilla', price: 599.0, stock: 10, minStock: 4 },
  { sku: 'MF-006', name: 'Sudadera oversize', category: 'Ropa', size: 'L', color: 'Morado', price: 420.0, stock: 3, minStock: 4 },
  { sku: 'MF-007', name: 'Sandalias plataforma', category: 'Calzado', size: '24', color: 'Beige', price: 395.0, stock: 7, minStock: 3 },
  { sku: 'MF-008', name: 'Botines gamuza', category: 'Calzado', size: '25', color: 'Camel', price: 780.0, stock: 5, minStock: 2 },
  { sku: 'MF-009', name: 'Zapatillas deportivas', category: 'Calzado', size: '27', color: 'Blanco', price: 650.0, stock: 9, minStock: 3 },
  { sku: 'MF-010', name: 'Bolsa tote acolchada', category: 'Accesorio', size: 'Única', color: 'Fucsia', price: 340.0, stock: 6, minStock: 3 },
  { sku: 'MF-011', name: 'Lentes de sol cat-eye', category: 'Accesorio', size: 'Única', color: 'Negro', price: 185.0, stock: 12, minStock: 4 },
  { sku: 'MF-012', name: 'Mascada de seda', category: 'Accesorio', size: 'Única', color: 'Turquesa', price: 145.0, stock: 1, minStock: 4 },
];

async function insertDemoDataset(options: { checkEmptyClients: boolean }): Promise<void> {
  const db = getDb();

  // Ensure a default proveedor if possible
  let defaultProveedorId = await getDefaultProveedorId();
  if (!defaultProveedorId) {
    defaultProveedorId = await getOrCreateProveedorByName('Textil Guadalajara');
  }
  const defaultEmpleadoId = await getDefaultEmpleadoId();

  // 1. Insert productos
  const productoPayload = DEMO_VARIANTS.map((v) => ({
    nombre: v.name,
    categoria: v.category,
    ...(defaultProveedorId !== null ? { id_proveedor: defaultProveedorId } : {}),
  }));

  const { data: insertedProductos, error: prodErr } = await db
    .from('producto')
    .insert(productoPayload)
    .select('id_producto, nombre, categoria');

  if (prodErr || !insertedProductos) {
    throw new Error(`No se pudieron insertar productos de ejemplo: ${prodErr?.message ?? 'Error desconocido'}`);
  }

  // 2. Insert variantes
  const variantePayload = DEMO_VARIANTS.map((v, idx) => ({
    sku: v.sku,
    id_producto: insertedProductos[idx].id_producto,
    talla: v.size,
    color: v.color,
    precio: v.price,
    stock: v.stock,
    stock_minimo: v.minStock,
  }));

  const { error: varErr } = await db.from('variante').insert(variantePayload);
  if (varErr) {
    throw new Error(`No se pudieron insertar variantes de ejemplo: ${varErr.message}`);
  }

  // 3. Insert clientes (if empty or resetting)
  let clientRows: RawCliente[] = [];
  let shouldInsertClients = true;

  if (options.checkEmptyClients) {
    const { data: existingClients } = await db.from('cliente').select('*').limit(10);
    if (existingClients && existingClients.length > 0) {
      shouldInsertClients = false;
      clientRows = existingClients as RawCliente[];
    }
  }

  if (shouldInsertClients) {
    const { data: insertedClients, error: cliErr } = await db
      .from('cliente')
      .insert([
        {
          nombre: 'Sofía Ramírez',
          telefono: '55 1234 5678',
          correo: 'sofia.ramirez@correo.mx',
          frecuente: true,
          puntos: 42,
          fecha_registro: daysAgoIso(20, 11, 0),
        },
        {
          nombre: 'Carlos Mendoza',
          telefono: '55 8765 4321',
          correo: 'carlos.mendoza@correo.mx',
          frecuente: false,
          puntos: 0,
          fecha_registro: daysAgoIso(14, 16, 30),
        },
        {
          nombre: 'Valeria Torres',
          telefono: '33 2468 1357',
          correo: null,
          frecuente: true,
          puntos: 18,
          fecha_registro: daysAgoIso(8, 12, 10),
        },
      ])
      .select('*');

    if (cliErr) {
      throw new Error(`No se pudieron insertar clientes de ejemplo: ${cliErr.message}`);
    }
    clientRows = (insertedClients ?? []) as RawCliente[];
  }

  const sofiaId = clientRows[0]?.id_cliente ?? null;
  const carlosId = clientRows[1]?.id_cliente ?? null;
  const valeriaId = clientRows[2]?.id_cliente ?? sofiaId;

  // 4. Insert sample ventas, detalle_venta, and pago
  const sampleSalesSpec = [
    {
      fecha_hora: daysAgoIso(5, 12, 20),
      subtotal: 848.5,
      descuento: 84.85,
      total: 763.65,
      id_cliente: sofiaId,
      items: [
        { sku: 'MF-005', cantidad: 1, precio_aplicado: 599.0 },
        { sku: 'MF-001', cantidad: 1, precio_aplicado: 249.5 },
      ],
      pago: {
        metodo: 'Tarjeta',
        importe: 763.65,
        recibido: 763.65,
        cambio: 0,
        referencia: 'AUT-894210',
        estado: 'Pagado',
      },
    },
    {
      fecha_hora: daysAgoIso(3, 17, 45),
      subtotal: 700.0,
      descuento: 0,
      total: 700.0,
      id_cliente: null,
      items: [{ sku: 'MF-002', cantidad: 2, precio_aplicado: 350.0 }],
      pago: {
        metodo: 'Efectivo',
        importe: 700.0,
        recibido: 1000.0,
        cambio: 300.0,
        referencia: null,
        estado: 'Pagado',
      },
    },
    {
      fecha_hora: daysAgoIso(1, 15, 10),
      subtotal: 1120.0,
      descuento: 112.0,
      total: 1008.0,
      id_cliente: valeriaId,
      items: [
        { sku: 'MF-008', cantidad: 1, precio_aplicado: 780.0 },
        { sku: 'MF-010', cantidad: 1, precio_aplicado: 340.0 },
      ],
      pago: {
        metodo: 'Tarjeta',
        importe: 1008.0,
        recibido: 1008.0,
        cambio: 0,
        referencia: 'AUT-331045',
        estado: 'Pagado',
      },
    },
    {
      fecha_hora: daysAgoIso(0, 10, 35),
      subtotal: 770.0,
      descuento: 0,
      total: 770.0,
      id_cliente: carlosId,
      items: [
        { sku: 'MF-009', cantidad: 1, precio_aplicado: 650.0 },
        { sku: 'MF-003', cantidad: 1, precio_aplicado: 120.0 },
      ],
      pago: {
        metodo: 'Efectivo',
        importe: 770.0,
        recibido: 800.0,
        cambio: 30.0,
        referencia: null,
        estado: 'Pagado',
      },
    },
  ];

  const insertedSaleIds: (string | number)[] = [];
  for (const spec of sampleSalesSpec) {
    const { data: ventaRow, error: ventaErr } = await db
      .from('venta')
      .insert({
        fecha_hora: spec.fecha_hora,
        subtotal: spec.subtotal,
        descuento: spec.descuento,
        total: spec.total,
        id_cliente: spec.id_cliente,
        ...(defaultEmpleadoId !== null ? { id_empleado: defaultEmpleadoId } : {}),
      })
      .select('id_venta')
      .single();

    if (ventaErr || !ventaRow) {
      throw new Error(`No se pudieron insertar ventas de ejemplo: ${ventaErr?.message ?? 'Error'}`);
    }

    insertedSaleIds.push(ventaRow.id_venta);

    const { error: detErr } = await db.from('detalle_venta').insert(
      spec.items.map((item) => ({
        id_venta: ventaRow.id_venta,
        sku: item.sku,
        cantidad: item.cantidad,
        precio_aplicado: item.precio_aplicado,
      }))
    );
    if (detErr) {
      throw new Error(`No se pudieron insertar detalles de venta de ejemplo: ${detErr.message}`);
    }

    const { error: pagoErr } = await db.from('pago').insert({
      id_venta: ventaRow.id_venta,
      ...spec.pago,
    });
    if (pagoErr) {
      throw new Error(`No se pudieron insertar pagos de ejemplo: ${pagoErr.message}`);
    }
  }

  // 5. Insert initial movimientos
  const movementsPayload = [
    {
      sku: 'MF-005',
      tipo: 'Entrada',
      cantidad: 11,
      motivo: 'Proveedor: Textil Guadalajara (Stock: 0 → 11)',
      fecha_hora: daysAgoIso(6, 9, 30),
      ...(defaultProveedorId !== null ? { id_proveedor: defaultProveedorId } : {}),
    },
    {
      sku: 'MF-005',
      tipo: 'Salida',
      cantidad: 1,
      motivo: `Venta ${formatFolio(insertedSaleIds[0] ?? 1)}`,
      fecha_hora: daysAgoIso(5, 12, 20),
    },
    {
      sku: 'MF-002',
      tipo: 'Salida',
      cantidad: 2,
      motivo: `Venta ${formatFolio(insertedSaleIds[1] ?? 2)}`,
      fecha_hora: daysAgoIso(3, 17, 45),
    },
    {
      sku: 'MF-012',
      tipo: 'Ajuste',
      cantidad: 1,
      motivo: 'Exhibición en maniquí dañada (Stock: 2 → 1)',
      fecha_hora: daysAgoIso(2, 14, 0),
    },
    {
      sku: 'MF-003',
      tipo: 'Salida',
      cantidad: 1,
      motivo: `Venta ${formatFolio(insertedSaleIds[3] ?? 4)}`,
      fecha_hora: daysAgoIso(0, 10, 35),
    },
  ];

  const { error: movErr } = await db
    .from('movimiento_inventario')
    .insert(movementsPayload);

  if (movErr) {
    throw new Error(`No se pudieron insertar movimientos de ejemplo: ${movErr.message}`);
  }
}

export async function seedDemoDataIfEmpty(): Promise<boolean> {
  const db = getDb();
  const { count, error } = await db
    .from('variante')
    .select('sku', { count: 'exact', head: true });

  if (error) {
    throw new Error(`Error al verificar inventario inicial: ${error.message}`);
  }

  if ((count ?? 0) === 0) {
    await insertDemoDataset({ checkEmptyClients: true });
    return true;
  }
  return false;
}

export async function resetDatabaseWithDemoData(): Promise<AllAppData> {
  const db = getDb();

  // Delete in child-to-parent order to respect foreign keys
  const steps: { table: string; pk: string }[] = [
    { table: 'pago', pk: 'id_pago' },
    { table: 'detalle_venta', pk: 'id_detalle' },
    { table: 'movimiento_inventario', pk: 'id_movimiento' },
    { table: 'venta', pk: 'id_venta' },
    { table: 'variante', pk: 'sku' },
    { table: 'producto', pk: 'id_producto' },
    { table: 'cliente', pk: 'id_cliente' },
  ];

  for (const step of steps) {
    const { error } = await db.from(step.table).delete().not(step.pk, 'is', null);
    if (error) {
      throw new Error(`Error al limpiar la tabla ${step.table}: ${error.message}`);
    }
  }

  await insertDemoDataset({ checkEmptyClients: false });
  return await fetchAllAppData();
}

export async function createVariantInDb(
  data: Omit<ProductVariant, 'id' | 'productId'>
): Promise<ProductVariant> {
  const db = getDb();
  const cleanSku = data.sku.trim().toUpperCase();
  const cleanName = data.name.trim();

  // Check unique SKU
  const { data: existingSku, error: skuCheckErr } = await db
    .from('variante')
    .select('sku')
    .ilike('sku', cleanSku)
    .limit(1);

  if (skuCheckErr) {
    throw new Error(`Error al validar SKU: ${skuCheckErr.message}`);
  }
  if (existingSku && existingSku.length > 0) {
    throw new Error(`Ya existe una variante con el SKU ${cleanSku}.`);
  }

  // Reuse or create producto
  const { data: existingProducts, error: prodLookupErr } = await db
    .from('producto')
    .select('id_producto, nombre, categoria')
    .ilike('nombre', cleanName)
    .eq('categoria', data.category)
    .limit(1);

  if (prodLookupErr) {
    throw new Error(`Error al buscar producto: ${prodLookupErr.message}`);
  }

  let productId: string | number;
  if (existingProducts && existingProducts.length > 0) {
    productId = existingProducts[0].id_producto;
  } else {
    const defaultProveedorId = await getDefaultProveedorId();
    const { data: newProd, error: prodInsertErr } = await db
      .from('producto')
      .insert({
        nombre: cleanName,
        categoria: data.category,
        ...(defaultProveedorId !== null ? { id_proveedor: defaultProveedorId } : {}),
      })
      .select('id_producto')
      .single();

    if (prodInsertErr || !newProd) {
      throw new Error(`Error al crear producto: ${prodInsertErr?.message ?? 'Error'}`);
    }
    productId = newProd.id_producto;
  }

  const { error: varInsertErr } = await db.from('variante').insert({
    sku: cleanSku,
    id_producto: productId,
    talla: data.size.trim(),
    color: data.color.trim(),
    precio: data.price,
    stock: data.stock,
    stock_minimo: data.minStock,
  });

  if (varInsertErr) {
    throw new Error(`Error al guardar variante: ${varInsertErr.message}`);
  }

  return {
    id: cleanSku,
    productId,
    sku: cleanSku,
    name: cleanName,
    category: data.category,
    size: data.size.trim(),
    color: data.color.trim(),
    price: data.price,
    stock: data.stock,
    minStock: data.minStock,
  };
}

export async function updateVariantInDb(
  originalSku: string,
  updated: ProductVariant
): Promise<ProductVariant> {
  const db = getDb();
  const cleanSku = updated.sku.trim().toUpperCase();
  const cleanName = updated.name.trim();

  if (cleanSku !== originalSku) {
    const { data: dup, error: dupErr } = await db
      .from('variante')
      .select('sku')
      .ilike('sku', cleanSku)
      .limit(1);

    if (dupErr) throw new Error(`Error al validar SKU: ${dupErr.message}`);
    if (dup && dup.length > 0) {
      throw new Error(`Ya existe otra variante con el SKU ${cleanSku}.`);
    }
  }

  // Resolve producto: reuse matching (name, category), or update if exclusive, or create new
  let targetProductId = updated.productId;
  const { data: matchingProds } = await db
    .from('producto')
    .select('id_producto')
    .ilike('nombre', cleanName)
    .eq('categoria', updated.category)
    .limit(1);

  if (matchingProds && matchingProds.length > 0) {
    targetProductId = matchingProds[0].id_producto;
  } else if (targetProductId !== undefined) {
    // Check if other variants share this id_producto
    const { count } = await db
      .from('variante')
      .select('sku', { count: 'exact', head: true })
      .eq('id_producto', targetProductId);

    if ((count ?? 0) <= 1) {
      const { error: updProdErr } = await db
        .from('producto')
        .update({ nombre: cleanName, categoria: updated.category })
        .eq('id_producto', targetProductId);
      if (updProdErr) {
        throw new Error(`Error al actualizar producto: ${updProdErr.message}`);
      }
    } else {
      const defaultProveedorId = await getDefaultProveedorId();
      const { data: newProd, error: newProdErr } = await db
        .from('producto')
        .insert({
          nombre: cleanName,
          categoria: updated.category,
          ...(defaultProveedorId !== null ? { id_proveedor: defaultProveedorId } : {}),
        })
        .select('id_producto')
        .single();
      if (newProdErr || !newProd) {
        throw new Error(`Error al crear producto: ${newProdErr?.message ?? 'Error'}`);
      }
      targetProductId = newProd.id_producto;
    }
  } else {
    const defaultProveedorId = await getDefaultProveedorId();
    const { data: newProd, error: newProdErr } = await db
      .from('producto')
      .insert({
        nombre: cleanName,
        categoria: updated.category,
        ...(defaultProveedorId !== null ? { id_proveedor: defaultProveedorId } : {}),
      })
      .select('id_producto')
      .single();
    if (newProdErr || !newProd) {
      throw new Error(`Error al crear producto: ${newProdErr?.message ?? 'Error'}`);
    }
    targetProductId = newProd.id_producto;
  }

  const { error: updVarErr } = await db
    .from('variante')
    .update({
      sku: cleanSku,
      id_producto: targetProductId,
      talla: updated.size.trim(),
      color: updated.color.trim(),
      precio: updated.price,
      stock: updated.stock,
      stock_minimo: updated.minStock,
    })
    .eq('sku', originalSku);

  if (updVarErr) {
    if (cleanSku !== originalSku) {
      throw new Error(
        `No se pudo cambiar el SKU porque ya tiene registros asociados (${updVarErr.message}).`
      );
    }
    throw new Error(`Error al actualizar variante: ${updVarErr.message}`);
  }

  return {
    ...updated,
    id: cleanSku,
    sku: cleanSku,
    productId: targetProductId,
    name: cleanName,
    size: updated.size.trim(),
    color: updated.color.trim(),
  };
}

export async function deleteVariantInDb(sku: string): Promise<void> {
  const db = getDb();
  const { error } = await db.from('variante').delete().eq('sku', sku);
  if (error) {
    if (error.code === '23503') {
      throw new Error(
        'No se puede eliminar esta variante porque ya tiene ventas o movimientos en el historial.'
      );
    }
    throw new Error(`Error al eliminar variante: ${error.message}`);
  }
}

export async function createClientInDb(data: {
  name: string;
  phone: string;
  email?: string;
  isFrequent: boolean;
  points: number;
}): Promise<Client> {
  const db = getDb();
  const nowIso = new Date().toISOString();

  const { data: inserted, error } = await db
    .from('cliente')
    .insert({
      nombre: data.name.trim(),
      telefono: data.phone.trim(),
      correo: data.email?.trim() || null,
      frecuente: data.isFrequent,
      puntos: data.points,
      fecha_registro: nowIso,
    })
    .select('*')
    .single();

  if (error || !inserted) {
    throw new Error(`Error al registrar cliente: ${error?.message ?? 'Error'}`);
  }

  const row = inserted as RawCliente;
  return {
    id: String(row.id_cliente),
    name: row.nombre,
    phone: row.telefono ?? '',
    email: row.correo ?? '',
    isFrequent: Boolean(row.frecuente),
    points: Number(row.puntos ?? 0),
    createdAt: row.fecha_registro ?? nowIso,
  };
}

export async function updateClientInDb(client: Client): Promise<Client> {
  const db = getDb();
  const idFilter = Number.isNaN(Number(client.id)) ? client.id : Number(client.id);

  const { data: updated, error } = await db
    .from('cliente')
    .update({
      nombre: client.name.trim(),
      telefono: client.phone.trim(),
      correo: client.email?.trim() || null,
      frecuente: client.isFrequent,
      puntos: client.points,
    })
    .eq('id_cliente', idFilter)
    .select('*')
    .single();

  if (error || !updated) {
    throw new Error(`Error al actualizar cliente: ${error?.message ?? 'Error'}`);
  }

  const row = updated as RawCliente;
  return {
    id: String(row.id_cliente),
    name: row.nombre,
    phone: row.telefono ?? '',
    email: row.correo ?? '',
    isFrequent: Boolean(row.frecuente),
    points: Number(row.puntos ?? 0),
    createdAt: row.fecha_registro ?? client.createdAt,
  };
}

export async function registerEntryInDb(params: {
  sku: string;
  quantity: number;
  supplier: string;
}): Promise<{ newStock: number }> {
  const db = getDb();
  if (!Number.isInteger(params.quantity) || params.quantity <= 0) {
    throw new Error('La cantidad recibida debe ser un entero mayor a 0.');
  }
  const supplier = params.supplier.trim();
  if (!supplier) {
    throw new Error('El nombre del proveedor es obligatorio.');
  }

  const { data: currentVar, error: fetchErr } = await db
    .from('variante')
    .select('sku, stock')
    .eq('sku', params.sku)
    .single();

  if (fetchErr || !currentVar) {
    throw new Error(`No se encontró la variante ${params.sku}.`);
  }

  const prevStock = Number(currentVar.stock ?? 0);
  const newStock = prevStock + params.quantity;
  const proveedorId = await getOrCreateProveedorByName(supplier);

  const { error: updErr } = await db
    .from('variante')
    .update({ stock: newStock })
    .eq('sku', params.sku);

  if (updErr) {
    throw new Error(`Error al actualizar stock: ${updErr.message}`);
  }

  const { error: movErr } = await db.from('movimiento_inventario').insert({
    sku: params.sku,
    tipo: 'Entrada',
    cantidad: params.quantity,
    motivo: `Proveedor: ${supplier} (${prevStock} → ${newStock})`,
    fecha_hora: new Date().toISOString(),
    ...(proveedorId !== null ? { id_proveedor: proveedorId } : {}),
  });

  if (movErr) {
    // Rollback stock update so data is never left half-written
    await db.from('variante').update({ stock: prevStock }).eq('sku', params.sku);
    throw new Error(`Error al registrar movimiento de entrada: ${movErr.message}`);
  }

  return { newStock };
}

export async function registerAdjustmentInDb(params: {
  sku: string;
  newStock: number;
  reason: string;
}): Promise<{ newStock: number }> {
  const db = getDb();
  if (!Number.isInteger(params.newStock) || params.newStock < 0) {
    throw new Error('El stock nunca puede ser negativo.');
  }
  const reason = params.reason.trim();
  if (!reason) {
    throw new Error('El motivo del ajuste es obligatorio.');
  }

  const { data: currentVar, error: fetchErr } = await db
    .from('variante')
    .select('sku, stock')
    .eq('sku', params.sku)
    .single();

  if (fetchErr || !currentVar) {
    throw new Error(`No se encontró la variante ${params.sku}.`);
  }

  const prevStock = Number(currentVar.stock ?? 0);
  if (params.newStock === prevStock) {
    throw new Error(`El nuevo stock es igual al actual (${prevStock} pzas).`);
  }

  const diff = Math.abs(params.newStock - prevStock);

  const { error: updErr } = await db
    .from('variante')
    .update({ stock: params.newStock })
    .eq('sku', params.sku);

  if (updErr) {
    throw new Error(`Error al ajustar stock: ${updErr.message}`);
  }

  const { error: movErr } = await db.from('movimiento_inventario').insert({
    sku: params.sku,
    tipo: 'Ajuste',
    cantidad: diff,
    motivo: `${reason} (${prevStock} → ${params.newStock})`,
    fecha_hora: new Date().toISOString(),
  });

  if (movErr) {
    await db.from('variante').update({ stock: prevStock }).eq('sku', params.sku);
    throw new Error(`Error al registrar movimiento de ajuste: ${movErr.message}`);
  }

  return { newStock: params.newStock };
}

export async function completeSaleInDb(params: {
  cart: CartItem[];
  client: Client | null;
  payment: {
    method: PaymentMethod;
    cashReceived?: number;
    cardAuthRef?: string;
  };
}): Promise<{
  sale: Sale;
  lowStockAlerts: ProductVariant[];
}> {
  const db = getDb();
  const { cart, client, payment } = params;

  if (cart.length === 0) {
    throw new Error('El carrito está vacío.');
  }

  // 1. Validate live stock & prices from Supabase before writing
  const skus = cart.map((c) => c.sku);
  const { data: liveVariants, error: liveErr } = await db
    .from('variante')
    .select('*')
    .in('sku', skus);

  if (liveErr || !liveVariants) {
    throw new Error(`No se pudo verificar el stock actual: ${liveErr?.message ?? 'Error'}`);
  }

  const { data: liveProducts } = await db.from('producto').select('*');
  const prodMap = new Map<string, RawProducto>();
  for (const p of (liveProducts ?? []) as RawProducto[]) {
    prodMap.set(String(p.id_producto), p);
  }

  const liveVarMap = new Map<string, RawVariante>();
  for (const v of liveVariants as RawVariante[]) {
    liveVarMap.set(v.sku, v);
  }

  for (const item of cart) {
    const liveVar = liveVarMap.get(item.sku);
    if (!liveVar) {
      throw new Error(`La variante ${item.name} (${item.sku}) ya no existe en la base de datos.`);
    }
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(`La cantidad de ${item.name} debe ser un entero mayor a 0.`);
    }
    if (item.unitPrice <= 0) {
      throw new Error(`El precio de ${item.name} debe ser mayor a $0.00.`);
    }
    const availableStock = Number(liveVar.stock ?? 0);
    if (item.quantity > availableStock) {
      throw new Error(
        `Stock insuficiente para ${item.name} (${item.sku}). Disponibles: ${availableStock}.`
      );
    }
  }

  const isFrequent = Boolean(client?.isFrequent);
  const subtotal =
    Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) /
    100;
  const { discountPercent, discountAmount, total } = calculateDiscount(subtotal, isFrequent);

  if (payment.method === 'efectivo') {
    if (payment.cashReceived === undefined || payment.cashReceived < total) {
      throw new Error('El monto recibido en efectivo es menor al total.');
    }
  } else if (!payment.cardAuthRef?.trim()) {
    throw new Error('La referencia de autorización de tarjeta es obligatoria.');
  }

  const nowIso = new Date().toISOString();
  const pointsEarned = isFrequent ? Math.floor(total / 100) : 0;
  const clientIdValue = client
    ? Number.isNaN(Number(client.id))
      ? client.id
      : Number(client.id)
    : null;
  const defaultEmpleadoId = await getDefaultEmpleadoId();

  // Track rollback state
  let createdVentaId: string | number | null = null;
  let createdMovIds: (string | number)[] = [];
  const updatedStocksForRollback: { sku: string; prevStock: number }[] = [];

  const rollback = async () => {
    if (createdMovIds.length > 0) {
      await db.from('movimiento_inventario').delete().in('id_movimiento', createdMovIds);
    }
    for (const r of updatedStocksForRollback) {
      await db.from('variante').update({ stock: r.prevStock }).eq('sku', r.sku);
    }
    if (createdVentaId !== null) {
      await db.from('pago').delete().eq('id_venta', createdVentaId);
      await db.from('detalle_venta').delete().eq('id_venta', createdVentaId);
      await db.from('venta').delete().eq('id_venta', createdVentaId);
    }
  };

  try {
    // Step 1: Insert venta
    const { data: ventaRow, error: ventaErr } = await db
      .from('venta')
      .insert({
        fecha_hora: nowIso,
        subtotal,
        descuento: discountAmount,
        total,
        id_cliente: clientIdValue,
        ...(defaultEmpleadoId !== null ? { id_empleado: defaultEmpleadoId } : {}),
      })
      .select('*')
      .single();

    if (ventaErr || !ventaRow) {
      throw new Error(`No se pudo registrar la venta: ${ventaErr?.message ?? 'Error'}`);
    }
    createdVentaId = ventaRow.id_venta;
    const folio = formatFolio(createdVentaId!);

    // Step 2: Insert detalle_venta
    const { error: detErr } = await db.from('detalle_venta').insert(
      cart.map((item) => ({
        id_venta: createdVentaId,
        sku: item.sku,
        cantidad: item.quantity,
        precio_aplicado: item.unitPrice,
      }))
    );
    if (detErr) {
      throw new Error(`No se pudo guardar el detalle de la venta: ${detErr.message}`);
    }

    // Step 3: Insert pago
    const change =
      payment.method === 'efectivo' && payment.cashReceived !== undefined
        ? Math.round((payment.cashReceived - total) * 100) / 100
        : 0;

    const { error: pagoErr } = await db.from('pago').insert({
      id_venta: createdVentaId,
      metodo: payment.method === 'tarjeta' ? 'Tarjeta' : 'Efectivo',
      importe: total,
      recibido: payment.method === 'efectivo' ? payment.cashReceived : total,
      cambio: payment.method === 'efectivo' ? change : 0,
      referencia: payment.method === 'tarjeta' ? payment.cardAuthRef?.trim() : null,
      estado: 'Pagado',
    });
    if (pagoErr) {
      throw new Error(`No se pudo registrar el pago: ${pagoErr.message}`);
    }

    // Step 4: Subtract stock in variante
    const lowStockAlerts: ProductVariant[] = [];
    for (const item of cart) {
      const liveVar = liveVarMap.get(item.sku)!;
      const prevStock = Number(liveVar.stock);
      const newStock = prevStock - item.quantity;
      if (newStock < 0) {
        throw new Error(`El stock de ${item.name} no puede quedar negativo.`);
      }

      const { error: stockErr } = await db
        .from('variante')
        .update({ stock: newStock })
        .eq('sku', item.sku);

      if (stockErr) {
        throw new Error(`No se pudo descontar el stock de ${item.sku}: ${stockErr.message}`);
      }
      updatedStocksForRollback.push({ sku: item.sku, prevStock });

      const minStock = Number(liveVar.stock_minimo ?? 0);
      if (newStock <= minStock) {
        const prod = prodMap.get(String(liveVar.id_producto));
        lowStockAlerts.push({
          id: liveVar.sku,
          productId: liveVar.id_producto,
          sku: liveVar.sku,
          name: prod?.nombre ?? item.name,
          category: normalizeCategory(prod?.categoria),
          size: liveVar.talla,
          color: liveVar.color,
          price: Number(liveVar.precio),
          stock: newStock,
          minStock,
        });
      }
    }

    // Step 5: Insert movimiento_inventario ('Salida')
    const { data: insertedMovs, error: movErr } = await db
      .from('movimiento_inventario')
      .insert(
        cart.map((item) => {
          const prev = Number(liveVarMap.get(item.sku)!.stock);
          const next = prev - item.quantity;
          return {
            sku: item.sku,
            tipo: 'Salida',
            cantidad: item.quantity,
            motivo: `Venta ${folio} (${prev} → ${next})`,
            fecha_hora: nowIso,
          };
        })
      )
      .select('id_movimiento');

    if (movErr) {
      throw new Error(`No se pudieron registrar los movimientos de inventario: ${movErr.message}`);
    }
    createdMovIds = (insertedMovs ?? []).map((m) => m.id_movimiento);

    // Step 6: Add points if frequent client
    if (client && pointsEarned > 0 && clientIdValue !== null) {
      const { data: freshClient, error: cliReadErr } = await db
        .from('cliente')
        .select('puntos')
        .eq('id_cliente', clientIdValue)
        .single();

      if (cliReadErr || !freshClient) {
        throw new Error(`No se pudieron consultar los puntos del cliente: ${cliReadErr?.message ?? 'Error'}`);
      }

      const nextPoints = Number(freshClient.puntos ?? 0) + pointsEarned;
      const { error: cliUpdErr } = await db
        .from('cliente')
        .update({ puntos: nextPoints })
        .eq('id_cliente', clientIdValue);

      if (cliUpdErr) {
        throw new Error(`No se pudieron sumar los puntos al cliente: ${cliUpdErr.message}`);
      }
    }

    const saleItems: SaleItem[] = cart.map((item) => ({
      variantId: item.variantId,
      sku: item.sku,
      name: item.name,
      size: item.size,
      color: item.color,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      subtotal: Math.round(item.unitPrice * item.quantity * 100) / 100,
    }));

    const sale: Sale = {
      id: String(createdVentaId),
      folio,
      createdAt: nowIso,
      clientId: client?.id ?? null,
      clientName: client?.name ?? 'Cliente general',
      clientIsFrequent: isFrequent,
      items: saleItems,
      subtotal,
      discountPercent,
      discountAmount,
      total,
      paymentMethod: payment.method,
      cashReceived: payment.method === 'efectivo' ? payment.cashReceived : undefined,
      change: payment.method === 'efectivo' ? change : undefined,
      cardAuthRef: payment.method === 'tarjeta' ? payment.cardAuthRef?.trim() : undefined,
      pointsEarned,
    };

    return { sale, lowStockAlerts };
  } catch (err) {
    await rollback();
    throw err;
  }
}
