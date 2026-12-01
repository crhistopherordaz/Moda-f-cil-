import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  HelpCircle,
  LayoutGrid,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { CatalogTab } from './components/CatalogTab';
import { ClientsTab } from './components/ClientsTab';
import { InventoryTab } from './components/InventoryTab';
import { PosTab } from './components/PosTab';
import { ReceiptModal } from './components/ReceiptModal';
import { ReportsTab } from './components/ReportsTab';
import { ToastContainer } from './components/ToastContainer';
import { WelcomeModal } from './components/WelcomeModal';
import {
  AppTab,
  CartItem,
  Client,
  InventoryMovement,
  PaymentMethod,
  ProductVariant,
  Sale,
  SaleItem,
  ToastMessage,
  ToastType,
} from './types';
import { calculateDiscount, formatMXN, generateId } from './utils/format';
import {
  getInitialClients,
  getInitialMovements,
  getInitialProducts,
  getInitialSales,
  INITIAL_NEXT_FOLIO,
  readStorage,
  STORAGE_KEYS,
  writeStorage,
} from './utils/storage';

const TABS: {
  id: AppTab;
  label: string;
  icon: typeof Store;
}[] = [
  { id: 'vender', label: 'Vender', icon: Store },
  { id: 'catalogo', label: 'Catálogo', icon: LayoutGrid },
  { id: 'inventario', label: 'Inventario', icon: Boxes },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'reportes', label: 'Reportes', icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('vender');

  const [products, setProducts] = useState<ProductVariant[]>(() =>
    readStorage<ProductVariant[]>(STORAGE_KEYS.PRODUCTS, getInitialProducts())
  );
  const [clients, setClients] = useState<Client[]>(() =>
    readStorage<Client[]>(STORAGE_KEYS.CLIENTS, getInitialClients())
  );
  const [sales, setSales] = useState<Sale[]>(() =>
    readStorage<Sale[]>(STORAGE_KEYS.SALES, getInitialSales())
  );
  const [movements, setMovements] = useState<InventoryMovement[]>(() =>
    readStorage<InventoryMovement[]>(STORAGE_KEYS.MOVEMENTS, getInitialMovements())
  );
  const [nextFolio, setNextFolio] = useState<number>(() =>
    readStorage<number>(STORAGE_KEYS.NEXT_FOLIO, INITIAL_NEXT_FOLIO)
  );
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(
    () => !readStorage<boolean>(STORAGE_KEYS.WELCOME_SEEN, false)
  );

  // POS active cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');

  // Receipt modal state
  const [activeReceipt, setActiveReceipt] = useState<{
    sale: Sale;
    lowStockAlerts: ProductVariant[];
    isReprint: boolean;
  } | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastType, title: string, description?: string) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  // Persist to localStorage safely
  useEffect(() => {
    writeStorage(STORAGE_KEYS.PRODUCTS, products);
  }, [products]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.CLIENTS, clients);
  }, [clients]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.SALES, sales);
  }, [sales]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.MOVEMENTS, movements);
  }, [movements]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.NEXT_FOLIO, nextFolio);
  }, [nextFolio]);

  const handleCloseWelcome = () => {
    setWelcomeOpen(false);
    writeStorage(STORAGE_KEYS.WELCOME_SEEN, true);
  };

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).length,
    [products]
  );

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // POS Handlers
  const handleAddToCart = (variant: ProductVariant, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      pushToast('error', 'Cantidad inválida', 'Debe ser un entero mayor a 0.');
      return;
    }

    const existing = cart.find((c) => c.variantId === variant.id);
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > variant.stock) {
      pushToast(
        'error',
        'Stock insuficiente',
        `Solo hay ${variant.stock} unidades disponibles de ${variant.name}.`
      );
      return;
    }

    setCart((prev) => {
      if (existing) {
        return prev.map((item) =>
          item.variantId === variant.id ? { ...item, quantity: nextQty } : item
        );
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          sku: variant.sku,
          name: variant.name,
          size: variant.size,
          color: variant.color,
          unitPrice: variant.price,
          quantity,
        },
      ];
    });

    pushToast('success', 'Agregado al carrito', `${quantity} × ${variant.name}`);
  };

  const handleUpdateCartQuantity = (variantId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      setCart((prev) => prev.filter((item) => item.variantId !== variantId));
      return;
    }
    const variant = products.find((p) => p.id === variantId);
    if (!variant) return;
    if (nextQuantity > variant.stock) {
      pushToast(
        'error',
        'Límite de stock',
        `Solo quedan ${variant.stock} unidades de ${variant.name}.`
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.variantId === variantId ? { ...item, quantity: nextQuantity } : item
      )
    );
  };

  const handleRemoveFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleQuickCreateClient = (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
  }): Client | null => {
    const newClient: Client = {
      id: generateId('cli'),
      name: data.name,
      phone: data.phone,
      email: data.email || '',
      isFrequent: data.isFrequent,
      points: 0,
      createdAt: new Date().toISOString(),
    };
    setClients((prev) => [newClient, ...prev]);
    setSelectedClientId(newClient.id);
    pushToast('success', 'Cliente registrado', `${newClient.name} seleccionado para la venta.`);
    return newClient;
  };

  const handleCompleteSale = (payment: {
    method: PaymentMethod;
    cashReceived?: number;
    cardAuthRef?: string;
  }): boolean => {
    if (cart.length === 0) {
      pushToast('error', 'Carrito vacío', 'Agrega productos antes de confirmar.');
      return false;
    }

    // Re-verify stock
    for (const item of cart) {
      const variant = products.find((p) => p.id === item.variantId);
      if (!variant || item.quantity > variant.stock || item.quantity <= 0 || item.unitPrice <= 0) {
        pushToast('error', 'Error de validación', `Revisa el stock y precio de ${item.name}.`);
        return false;
      }
    }

    const client = clients.find((c) => c.id === selectedClientId) ?? null;
    const isFrequent = Boolean(client?.isFrequent);
    const subtotal =
      Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) /
      100;
    const { discountPercent, discountAmount, total } = calculateDiscount(subtotal, isFrequent);

    if (payment.method === 'efectivo') {
      if (payment.cashReceived === undefined || payment.cashReceived < total) {
        pushToast('error', 'Monto insuficiente', `Se requiere al menos ${formatMXN(total)}.`);
        return false;
      }
    } else if (!payment.cardAuthRef?.trim()) {
      pushToast('error', 'Falta autorización', 'Captura la referencia de autorización.');
      return false;
    }

    const folio = `MF-${String(nextFolio).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();
    const pointsEarned = isFrequent ? Math.floor(total / 100) : 0;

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

    const newSale: Sale = {
      id: generateId('sale'),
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
      change:
        payment.method === 'efectivo' && payment.cashReceived !== undefined
          ? Math.round((payment.cashReceived - total) * 100) / 100
          : undefined,
      cardAuthRef: payment.method === 'tarjeta' ? payment.cardAuthRef?.trim() : undefined,
      pointsEarned,
    };

    const updatedAlerts: ProductVariant[] = [];
    const newMovements: InventoryMovement[] = [];

    const updatedProducts = products.map((variant) => {
      const soldItem = cart.find((c) => c.variantId === variant.id);
      if (!soldItem) return variant;

      const prevStock = variant.stock;
      const newStock = Math.max(0, prevStock - soldItem.quantity);
      const updatedVariant: ProductVariant = { ...variant, stock: newStock };

      if (newStock <= variant.minStock) {
        updatedAlerts.push(updatedVariant);
      }

      newMovements.push({
        id: generateId('mov'),
        createdAt: nowIso,
        type: 'salida',
        variantId: variant.id,
        sku: variant.sku,
        productName: variant.name,
        quantityDelta: -soldItem.quantity,
        previousStock: prevStock,
        newStock,
        note: `Venta ${folio}`,
      });

      return updatedVariant;
    });

    setProducts(updatedProducts);
    setMovements((prev) => [...newMovements, ...prev]);
    setSales((prev) => [newSale, ...prev]);
    setNextFolio((prev) => prev + 1);

    if (client && pointsEarned > 0) {
      setClients((prev) =>
        prev.map((c) =>
          c.id === client.id ? { ...c, points: c.points + pointsEarned } : c
        )
      );
    }

    setCart([]);
    setSelectedClientId('');
    setActiveReceipt({
      sale: newSale,
      lowStockAlerts: updatedAlerts,
      isReprint: false,
    });

    pushToast('success', `Venta ${folio} confirmada`, `Total cobrado: ${formatMXN(total)}`);
    if (updatedAlerts.length > 0) {
      pushToast(
        'warning',
        'Alerta de reposición',
        `${updatedAlerts.length} ${
          updatedAlerts.length === 1 ? 'producto quedó' : 'productos quedaron'
        } con stock bajo.`
      );
    }

    return true;
  };

  // Catalog Handlers
  const handleCreateVariant = (data: Omit<ProductVariant, 'id'>): boolean => {
    const newVariant: ProductVariant = {
      id: generateId('var'),
      ...data,
    };
    setProducts((prev) => [newVariant, ...prev]);
    pushToast('success', 'Variante agregada', `${newVariant.sku} · ${newVariant.name}`);
    return true;
  };

  const handleUpdateVariant = (updated: ProductVariant): boolean => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setCart((prev) =>
      prev.map((item) =>
        item.variantId === updated.id
          ? {
              ...item,
              sku: updated.sku,
              name: updated.name,
              size: updated.size,
              color: updated.color,
              unitPrice: updated.price,
              quantity: Math.min(item.quantity, Math.max(1, updated.stock)),
            }
          : item
      )
    );
    pushToast('success', 'Cambios guardados', `${updated.sku} · ${updated.name}`);
    return true;
  };

  const handleDeleteVariant = (variantId: string) => {
    const target = products.find((p) => p.id === variantId);
    setProducts((prev) => prev.filter((p) => p.id !== variantId));
    setCart((prev) => prev.filter((c) => c.variantId !== variantId));
    if (target) {
      pushToast('info', 'Variante eliminada', `${target.sku} · ${target.name}`);
    }
  };

  // Inventory Handlers
  const handleRegisterEntry = (params: {
    variantId: string;
    quantity: number;
    supplier: string;
  }): boolean => {
    const variant = products.find((p) => p.id === params.variantId);
    if (!variant) {
      pushToast('error', 'Producto no encontrado');
      return false;
    }
    if (!Number.isInteger(params.quantity) || params.quantity <= 0) {
      pushToast('error', 'Cantidad inválida', 'La cantidad debe ser mayor a 0.');
      return false;
    }

    const prevStock = variant.stock;
    const newStock = prevStock + params.quantity;

    setProducts((prev) =>
      prev.map((p) => (p.id === variant.id ? { ...p, stock: newStock } : p))
    );

    const mov: InventoryMovement = {
      id: generateId('mov'),
      createdAt: new Date().toISOString(),
      type: 'entrada',
      variantId: variant.id,
      sku: variant.sku,
      productName: variant.name,
      quantityDelta: params.quantity,
      previousStock: prevStock,
      newStock,
      note: `Proveedor: ${params.supplier}`,
    };
    setMovements((prev) => [mov, ...prev]);

    pushToast(
      'success',
      'Entrada registrada',
      `+${params.quantity} pzas a ${variant.sku} (Stock actual: ${newStock})`
    );
    return true;
  };

  const handleRegisterAdjustment = (params: {
    variantId: string;
    newStock: number;
    reason: string;
  }): boolean => {
    const variant = products.find((p) => p.id === params.variantId);
    if (!variant) {
      pushToast('error', 'Producto no encontrado');
      return false;
    }
    if (!Number.isInteger(params.newStock) || params.newStock < 0) {
      pushToast('error', 'Stock inválido', 'El stock nunca puede ser negativo.');
      return false;
    }

    const prevStock = variant.stock;
    const delta = params.newStock - prevStock;

    setProducts((prev) =>
      prev.map((p) => (p.id === variant.id ? { ...p, stock: params.newStock } : p))
    );

    const mov: InventoryMovement = {
      id: generateId('mov'),
      createdAt: new Date().toISOString(),
      type: 'ajuste',
      variantId: variant.id,
      sku: variant.sku,
      productName: variant.name,
      quantityDelta: delta,
      previousStock: prevStock,
      newStock: params.newStock,
      note: params.reason,
    };
    setMovements((prev) => [mov, ...prev]);

    pushToast(
      'success',
      'Ajuste guardado',
      `${variant.sku} actualizado a ${params.newStock} pzas.`
    );
    return true;
  };

  // Client Handlers
  const handleCreateClient = (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
    points: number;
  }): boolean => {
    const newClient: Client = {
      id: generateId('cli'),
      name: data.name,
      phone: data.phone,
      email: data.email || '',
      isFrequent: data.isFrequent,
      points: data.points,
      createdAt: new Date().toISOString(),
    };
    setClients((prev) => [newClient, ...prev]);
    pushToast('success', 'Cliente registrado', newClient.name);
    return true;
  };

  const handleUpdateClient = (updated: Client): boolean => {
    setClients((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    pushToast('success', 'Cliente actualizado', updated.name);
    return true;
  };

  // Reset Demo Data
  const handleResetDemoData = () => {
    const freshProducts = getInitialProducts();
    const freshClients = getInitialClients();
    const freshSales = getInitialSales();
    const freshMovements = getInitialMovements();

    setProducts(freshProducts);
    setClients(freshClients);
    setSales(freshSales);
    setMovements(freshMovements);
    setNextFolio(INITIAL_NEXT_FOLIO);
    setCart([]);
    setSelectedClientId('');

    writeStorage(STORAGE_KEYS.PRODUCTS, freshProducts);
    writeStorage(STORAGE_KEYS.CLIENTS, freshClients);
    writeStorage(STORAGE_KEYS.SALES, freshSales);
    writeStorage(STORAGE_KEYS.MOVEMENTS, freshMovements);
    writeStorage(STORAGE_KEYS.NEXT_FOLIO, INITIAL_NEXT_FOLIO);

    pushToast(
      'success',
      'Datos restablecidos',
      'Se cargaron las variantes, clientes y ventas de ejemplo.'
    );
  };

  return (
    <div className="min-h-screen bg-[#FFF7FB] text-slate-900 flex flex-col">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 h-14 sm:h-16 bg-white/90 backdrop-blur-md border-b border-pink-100">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('vender')}
            className="flex items-center gap-2 shrink-0 focus:outline-none"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#EC4899] via-[#8B5CF6] to-[#FB923C] text-white shadow-sm shadow-pink-500/20">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#EC4899] via-[#8B5CF6] to-[#FB923C] bg-clip-text text-transparent whitespace-nowrap">
              ModaFácil
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-1">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-h-[40px] inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-pink-50 text-[#EC4899]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'vender' && cartItemsCount > 0 && (
                    <span className="font-mono-num text-[11px] font-extrabold text-white bg-[#EC4899] rounded-md px-1.5 py-0.5 leading-none">
                      {cartItemsCount}
                    </span>
                  )}
                  {tab.id === 'inventario' && lowStockCount > 0 && (
                    <span className="font-mono-num text-[11px] font-extrabold text-white bg-red-500 rounded-md px-1.5 py-0.5 leading-none">
                      {lowStockCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Help / Guide Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWelcomeOpen(true)}
              aria-label="Ver guía rápida"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-pink-100 bg-[#FFF7FB] px-3 py-1.5 text-xs font-bold text-[#8B5CF6] hover:bg-purple-50 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Guía rápida</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-10">
        {activeTab === 'vender' && (
          <PosTab
            products={products}
            clients={clients}
            cart={cart}
            selectedClientId={selectedClientId}
            onSelectClient={setSelectedClientId}
            onQuickCreateClient={handleQuickCreateClient}
            onAddToCart={handleAddToCart}
            onUpdateCartQuantity={handleUpdateCartQuantity}
            onRemoveFromCart={handleRemoveFromCart}
            onClearCart={handleClearCart}
            onCompleteSale={handleCompleteSale}
            onNotifyError={(title, description) => pushToast('error', title, description)}
          />
        )}

        {activeTab === 'catalogo' && (
          <CatalogTab
            products={products}
            onCreateVariant={handleCreateVariant}
            onUpdateVariant={handleUpdateVariant}
            onDeleteVariant={handleDeleteVariant}
          />
        )}

        {activeTab === 'inventario' && (
          <InventoryTab
            products={products}
            movements={movements}
            onRegisterEntry={handleRegisterEntry}
            onRegisterAdjustment={handleRegisterAdjustment}
            onNotifyError={(title, description) => pushToast('error', title, description)}
          />
        )}

        {activeTab === 'clientes' && (
          <ClientsTab
            clients={clients}
            sales={sales}
            onCreateClient={handleCreateClient}
            onUpdateClient={handleUpdateClient}
          />
        )}

        {activeTab === 'reportes' && (
          <ReportsTab
            products={products}
            sales={sales}
            onPreviewReceipt={(sale) =>
              setActiveReceipt({ sale, lowStockAlerts: [], isReprint: true })
            }
            onResetDemoData={handleResetDemoData}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation (5 Tabs) */}
      <nav
        aria-label="Navegación inferior"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-pink-100 shadow-[0_-4px_20px_rgba(236,72,153,0.08)]"
      >
        <div className="grid grid-cols-5 h-16">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  isActive ? 'text-[#EC4899]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
                  {tab.id === 'vender' && cartItemsCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 font-mono-num text-[10px] font-extrabold text-white bg-[#EC4899] rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                      {cartItemsCount}
                    </span>
                  )}
                  {tab.id === 'inventario' && lowStockCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 font-mono-num text-[10px] font-extrabold text-white bg-red-500 rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                      {lowStockCount}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold tracking-tight leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <WelcomeModal open={welcomeOpen} onClose={handleCloseWelcome} />

      <ReceiptModal
        sale={activeReceipt?.sale ?? null}
        lowStockAlerts={activeReceipt?.lowStockAlerts ?? []}
        isReprint={activeReceipt?.isReprint ?? false}
        onNewSale={() => {
          setActiveReceipt(null);
          setActiveTab('vender');
        }}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
}
