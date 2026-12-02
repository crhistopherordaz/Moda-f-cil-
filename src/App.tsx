import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  Database,
  HelpCircle,
  LayoutGrid,
  Loader2,
  RefreshCw,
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
import { isSupabaseConfigured } from './lib/supabase';
import {
  AllAppData,
  completeSaleInDb,
  createClientInDb,
  createVariantInDb,
  deleteVariantInDb,
  fetchAllAppData,
  registerAdjustmentInDb,
  registerEntryInDb,
  resetDatabaseWithDemoData,
  seedDemoDataIfEmpty,
  updateClientInDb,
  updateVariantInDb,
} from './services/database';
import {
  AppTab,
  CartItem,
  Client,
  InventoryMovement,
  PaymentMethod,
  ProductVariant,
  Sale,
  ToastMessage,
  ToastType,
} from './types';
import { formatMXN, generateId } from './utils/format';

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

// Prevent duplicate initial seeding in React StrictMode
let bootInitPromise: Promise<{ seeded: boolean; data: AllAppData }> | null = null;

async function runInitialBoot(): Promise<{ seeded: boolean; data: AllAppData }> {
  const seeded = await seedDemoDataIfEmpty();
  const data = await fetchAllAppData();
  return { seeded, data };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('vender');

  const [products, setProducts] = useState<ProductVariant[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);

  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(isSupabaseConfigured);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string>('');
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(false);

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
      }, 4500);
    },
    []
  );

  const applyAppData = useCallback((data: AllAppData) => {
    setProducts(data.products);
    setClients(data.clients);
    setSales(data.sales);
    setMovements(data.movements);
  }, []);

  const refreshFromDb = useCallback(async () => {
    setIsSyncing(true);
    try {
      const fresh = await fetchAllAppData();
      applyAppData(fresh);
    } finally {
      setIsSyncing(false);
    }
  }, [applyAppData]);

  const loadInitialData = useCallback(
    async (forceRetry = false) => {
      if (!isSupabaseConfigured) return;
      setIsInitialLoading(true);
      setLoadError('');
      try {
        if (forceRetry || !bootInitPromise) {
          bootInitPromise = runInitialBoot();
        }
        const result = await bootInitPromise;
        applyAppData(result.data);
        if (result.seeded) {
          setWelcomeOpen(true);
        }
      } catch (err) {
        bootInitPromise = null;
        const msg = getErrorMessage(
          err,
          'No se pudo conectar con la base de datos de Supabase.'
        );
        setLoadError(msg);
        pushToast('error', 'Error de conexión', msg);
      } finally {
        setIsInitialLoading(false);
      }
    },
    [applyAppData, pushToast]
  );

  useEffect(() => {
    if (isSupabaseConfigured) {
      void loadInitialData(false);
    }
  }, [loadInitialData]);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= p.minStock).length,
    [products]
  );

  const cartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  // Missing Supabase env vars screen
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen bg-[#FFF7FB] text-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-pink-100 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EC4899] via-[#8B5CF6] to-[#FB923C] text-white shadow-md shadow-pink-500/20">
            <Database className="h-7 w-7" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              Falta configurar la base de datos
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Para usar <strong>ModaFácil</strong> con PostgreSQL en Supabase, configura las variables de entorno{' '}
              <span className="font-mono-num text-xs font-semibold text-[#8B5CF6]">
                VITE_SUPABASE_URL
              </span>{' '}
              y{' '}
              <span className="font-mono-num text-xs font-semibold text-[#8B5CF6]">
                VITE_SUPABASE_ANON_KEY
              </span>{' '}
              en la configuración de tu proyecto y recarga la página.
            </p>
          </div>
        </div>
      </div>
    );
  }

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

  const handleQuickCreateClient = async (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
  }): Promise<Client | null> => {
    try {
      const created = await createClientInDb({
        name: data.name,
        phone: data.phone,
        email: data.email,
        isFrequent: data.isFrequent,
        points: 0,
      });
      await refreshFromDb();
      setSelectedClientId(created.id);
      pushToast('success', 'Cliente registrado', `${created.name} seleccionado para la venta.`);
      return created;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo guardar el cliente',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
      return null;
    }
  };

  const handleCompleteSale = async (payment: {
    method: PaymentMethod;
    cashReceived?: number;
    cardAuthRef?: string;
  }): Promise<boolean> => {
    try {
      const selectedClient = clients.find((c) => c.id === selectedClientId) ?? null;
      const { sale, lowStockAlerts } = await completeSaleInDb({
        cart,
        client: selectedClient,
        payment,
      });

      await refreshFromDb();
      setCart([]);
      setSelectedClientId('');
      setActiveReceipt({
        sale,
        lowStockAlerts,
        isReprint: false,
      });

      pushToast(
        'success',
        `Venta ${sale.folio} confirmada`,
        `Total cobrado: ${formatMXN(sale.total)}`
      );
      if (lowStockAlerts.length > 0) {
        pushToast(
          'warning',
          'Alerta de reposición',
          `${lowStockAlerts.length} ${
            lowStockAlerts.length === 1 ? 'producto quedó' : 'productos quedaron'
          } con stock bajo.`
        );
      }

      return true;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo completar la venta',
        getErrorMessage(err, 'Ocurrió un error al guardar en la base de datos.')
      );
      return false;
    }
  };

  // Catalog Handlers
  const handleCreateVariant = async (
    data: Omit<ProductVariant, 'id' | 'productId'>
  ): Promise<boolean> => {
    try {
      const created = await createVariantInDb(data);
      await refreshFromDb();
      pushToast('success', 'Variante agregada', `${created.sku} · ${created.name}`);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo agregar la variante',
        getErrorMessage(err, 'Verifica los datos e intenta de nuevo.')
      );
      return false;
    }
  };

  const handleUpdateVariant = async (
    originalSku: string,
    updated: ProductVariant
  ): Promise<boolean> => {
    try {
      const saved = await updateVariantInDb(originalSku, updated);
      await refreshFromDb();
      setCart((prev) =>
        prev.map((item) =>
          item.variantId === originalSku
            ? {
                ...item,
                variantId: saved.sku,
                sku: saved.sku,
                name: saved.name,
                size: saved.size,
                color: saved.color,
                unitPrice: saved.price,
                quantity: Math.min(item.quantity, Math.max(1, saved.stock)),
              }
            : item
        )
      );
      pushToast('success', 'Cambios guardados', `${saved.sku} · ${saved.name}`);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo actualizar la variante',
        getErrorMessage(err, 'Verifica los datos e intenta de nuevo.')
      );
      return false;
    }
  };

  const handleDeleteVariant = async (sku: string): Promise<void> => {
    const target = products.find((p) => p.sku === sku);
    try {
      await deleteVariantInDb(sku);
      await refreshFromDb();
      setCart((prev) => prev.filter((c) => c.variantId !== sku));
      pushToast(
        'info',
        'Variante eliminada',
        target ? `${target.sku} · ${target.name}` : sku
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudo eliminar',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
    }
  };

  // Inventory Handlers
  const handleRegisterEntry = async (params: {
    variantId: string;
    quantity: number;
    supplier: string;
  }): Promise<boolean> => {
    try {
      const { newStock } = await registerEntryInDb({
        sku: params.variantId,
        quantity: params.quantity,
        supplier: params.supplier,
      });
      await refreshFromDb();
      pushToast(
        'success',
        'Entrada registrada',
        `+${params.quantity} pzas a ${params.variantId} (Stock actual: ${newStock})`
      );
      return true;
    } catch (err) {
      pushToast(
        'error',
        'Error al registrar entrada',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
      return false;
    }
  };

  const handleRegisterAdjustment = async (params: {
    variantId: string;
    newStock: number;
    reason: string;
  }): Promise<boolean> => {
    try {
      const { newStock } = await registerAdjustmentInDb({
        sku: params.variantId,
        newStock: params.newStock,
        reason: params.reason,
      });
      await refreshFromDb();
      pushToast(
        'success',
        'Ajuste guardado',
        `${params.variantId} actualizado a ${newStock} pzas.`
      );
      return true;
    } catch (err) {
      pushToast(
        'error',
        'Error al registrar ajuste',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
      return false;
    }
  };

  // Client Handlers
  const handleCreateClient = async (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
    points: number;
  }): Promise<boolean> => {
    try {
      const created = await createClientInDb(data);
      await refreshFromDb();
      pushToast('success', 'Cliente registrado', created.name);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo registrar el cliente',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
      return false;
    }
  };

  const handleUpdateClient = async (updated: Client): Promise<boolean> => {
    try {
      const saved = await updateClientInDb(updated);
      await refreshFromDb();
      pushToast('success', 'Cliente actualizado', saved.name);
      return true;
    } catch (err) {
      pushToast(
        'error',
        'No se pudo actualizar el cliente',
        getErrorMessage(err, 'Intenta de nuevo.')
      );
      return false;
    }
  };

  // Reset Demo Data
  const handleResetDemoData = async (): Promise<void> => {
    setIsSyncing(true);
    try {
      const fresh = await resetDatabaseWithDemoData();
      applyAppData(fresh);
      setCart([]);
      setSelectedClientId('');
      pushToast(
        'success',
        'Datos restablecidos',
        'Se cargaron las variantes, clientes y ventas de ejemplo en la base de datos.'
      );
    } catch (err) {
      pushToast(
        'error',
        'No se pudieron restablecer los datos',
        getErrorMessage(err, 'Verifica los permisos de Supabase.')
      );
    } finally {
      setIsSyncing(false);
    }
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

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {isSyncing && (
              <span
                aria-label="Sincronizando con la base de datos"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B5CF6]"
              >
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="hidden sm:inline">Sincronizando...</span>
              </span>
            )}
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
        {isInitialLoading ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-sm border border-pink-100 flex flex-col items-center justify-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-50 text-[#EC4899]">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Cargando ModaFácil...
            </h2>
            <p className="text-sm text-slate-500">
              Conectando con tu inventario y ventas en Supabase
            </p>
          </div>
        ) : loadError ? (
          <div className="rounded-3xl bg-white p-8 sm:p-10 text-center shadow-sm border border-red-200 max-w-lg mx-auto space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                No pudimos cargar los datos
              </h2>
              <p className="mt-1 text-sm text-red-600">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadInitialData(true)}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:opacity-95"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Reintentar</span>
            </button>
          </div>
        ) : (
          <>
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
          </>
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

      <WelcomeModal open={welcomeOpen} onClose={() => setWelcomeOpen(false)} />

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
