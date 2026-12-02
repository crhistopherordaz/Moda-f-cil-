import { FormEvent, useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  CreditCard,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CartItem, Category, Client, PaymentMethod, ProductVariant } from '../types';
import { calculateDiscount, formatMXN } from '../utils/format';

interface PosTabProps {
  products: ProductVariant[];
  clients: Client[];
  cart: CartItem[];
  selectedClientId: string;
  onSelectClient: (clientId: string) => void;
  onQuickCreateClient: (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
  }) => Promise<Client | null>;
  onAddToCart: (variant: ProductVariant, quantity: number) => void;
  onUpdateCartQuantity: (variantId: string, nextQuantity: number) => void;
  onRemoveFromCart: (variantId: string) => void;
  onClearCart: () => void;
  onCompleteSale: (payment: {
    method: PaymentMethod;
    cashReceived?: number;
    cardAuthRef?: string;
  }) => Promise<boolean>;
  onNotifyError: (title: string, description?: string) => void;
}

export function PosTab({
  products,
  clients,
  cart,
  selectedClientId,
  onSelectClient,
  onQuickCreateClient,
  onAddToCart,
  onUpdateCartQuantity,
  onRemoveFromCart,
  onClearCart,
  onCompleteSale,
  onNotifyError,
}: PosTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | Category>('Todas');
  const [qtyInputs, setQtyInputs] = useState<Record<string, string>>({});

  // Quick client modal/drawer state
  const [showQuickClient, setShowQuickClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newClientFrequent, setNewClientFrequent] = useState(true);
  const [quickClientError, setQuickClientError] = useState('');
  const [isCreatingClient, setIsCreatingClient] = useState(false);

  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [cashReceivedStr, setCashReceivedStr] = useState('');
  const [cardAuthRef, setCardAuthRef] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [isSubmittingSale, setIsSubmittingSale] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = categoryFilter === 'Todas' || p.category === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q)
      );
    });
  }, [products, searchTerm, categoryFilter]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const subtotal = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100
      ) / 100,
    [cart]
  );

  const isFrequent = Boolean(selectedClient?.isFrequent);
  const { discountPercent, discountAmount, total } = useMemo(
    () => calculateDiscount(subtotal, isFrequent),
    [subtotal, isFrequent]
  );

  const pointsToEarn = isFrequent ? Math.floor(total / 100) : 0;

  const cashReceivedNum = Number(cashReceivedStr);
  const hasValidCashInput = cashReceivedStr.trim() !== '' && Number.isFinite(cashReceivedNum);
  const changeAmount = hasValidCashInput
    ? Math.round((cashReceivedNum - total) * 100) / 100
    : 0;

  const handleQtyChange = (variantId: string, val: string) => {
    setQtyInputs((prev) => ({ ...prev, [variantId]: val }));
  };

  const handleAddClick = (variant: ProductVariant) => {
    const raw = qtyInputs[variant.id] ?? '1';
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      onNotifyError('Cantidad inválida', 'Ingresa un número entero mayor a 0.');
      return;
    }
    if (variant.price <= 0) {
      onNotifyError('Precio inválido', 'El producto debe tener un precio mayor a $0.00.');
      return;
    }
    const inCartQty = cart.find((c) => c.variantId === variant.id)?.quantity ?? 0;
    if (inCartQty + parsed > variant.stock) {
      const remaining = Math.max(0, variant.stock - inCartQty);
      onNotifyError(
        'Stock insuficiente',
        remaining > 0
          ? `Solo quedan ${remaining} unidades disponibles de ${variant.name} (${variant.sku}).`
          : `Ya agregaste todo el stock disponible de ${variant.name}.`
      );
      return;
    }
    onAddToCart(variant, parsed);
    setQtyInputs((prev) => ({ ...prev, [variant.id]: '1' }));
  };

  const handleCreateQuickClient = async (e: FormEvent) => {
    e.preventDefault();
    if (isCreatingClient) return;
    const name = newClientName.trim();
    const phone = newClientPhone.trim();
    if (!name) {
      setQuickClientError('Escribe el nombre del cliente.');
      return;
    }
    if (!phone) {
      setQuickClientError('Escribe el teléfono del cliente.');
      return;
    }
    setIsCreatingClient(true);
    try {
      const created = await onQuickCreateClient({
        name,
        phone,
        email: newClientEmail.trim(),
        isFrequent: newClientFrequent,
      });
      if (created) {
        setNewClientName('');
        setNewClientPhone('');
        setNewClientEmail('');
        setNewClientFrequent(true);
        setQuickClientError('');
        setShowQuickClient(false);
      }
    } finally {
      setIsCreatingClient(false);
    }
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingSale) return;
    setCheckoutError('');

    if (cart.length === 0) {
      const msg = 'Agrega al menos un producto al carrito antes de cobrar.';
      setCheckoutError(msg);
      onNotifyError('Carrito vacío', msg);
      return;
    }

    for (const item of cart) {
      const currentVariant = products.find((p) => p.id === item.variantId);
      if (!currentVariant) {
        const msg = `El producto ${item.name} ya no existe en el catálogo.`;
        setCheckoutError(msg);
        onNotifyError('Producto no disponible', msg);
        return;
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        const msg = `La cantidad de ${item.name} debe ser un entero mayor a 0.`;
        setCheckoutError(msg);
        onNotifyError('Cantidad inválida', msg);
        return;
      }
      if (item.unitPrice <= 0) {
        const msg = `El precio de ${item.name} debe ser mayor a $0.00.`;
        setCheckoutError(msg);
        onNotifyError('Precio inválido', msg);
        return;
      }
      if (item.quantity > currentVariant.stock) {
        const msg = `Stock insuficiente para ${item.name}. Disponibles: ${currentVariant.stock}.`;
        setCheckoutError(msg);
        onNotifyError('Stock insuficiente', msg);
        return;
      }
    }

    if (paymentMethod === 'efectivo') {
      if (!hasValidCashInput || cashReceivedNum < total) {
        const msg = `El monto recibido debe ser al menos ${formatMXN(total)}.`;
        setCheckoutError(msg);
        onNotifyError('Efectivo insuficiente', msg);
        return;
      }
      setIsSubmittingSale(true);
      try {
        const ok = await onCompleteSale({
          method: 'efectivo',
          cashReceived: Math.round(cashReceivedNum * 100) / 100,
        });
        if (ok) {
          setCashReceivedStr('');
          setCardAuthRef('');
          setCheckoutError('');
        }
      } finally {
        setIsSubmittingSale(false);
      }
    } else {
      const ref = cardAuthRef.trim();
      if (!ref) {
        const msg = 'Ingresa la referencia de autorización de la terminal.';
        setCheckoutError(msg);
        onNotifyError('Falta autorización', msg);
        return;
      }
      setIsSubmittingSale(true);
      try {
        const ok = await onCompleteSale({
          method: 'tarjeta',
          cardAuthRef: ref,
        });
        if (ok) {
          setCashReceivedStr('');
          setCardAuthRef('');
          setCheckoutError('');
        }
      } finally {
        setIsSubmittingSale(false);
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Product Search & Grid */}
      <section className="lg:col-span-7 space-y-4">
        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Buscar productos
              </h2>
              <p className="text-xs text-slate-500">
                Busca por SKU, nombre o color para agregar al carrito
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {filteredProducts.length} variantes disponibles
            </span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ej. MF-001, Blusa de lino, Tenis..."
              aria-label="Buscar producto por SKU o nombre"
              className="w-full min-h-[46px] rounded-2xl border border-slate-200 bg-[#FFF7FB]/60 pl-11 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#EC4899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-200 transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['Todas', 'Ropa', 'Calzado', 'Accesorio'] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#EC4899] text-white shadow-sm shadow-pink-500/25'
                      : 'bg-slate-100 text-slate-700 hover:bg-pink-50 hover:text-[#EC4899]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm border border-pink-100">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-50 text-[#EC4899]">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <h3 className="mt-3 font-display text-base font-bold text-slate-900">
              No encontramos productos
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Prueba con otro SKU, nombre o cambia la categoría seleccionada.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredProducts.map((variant) => {
              const inCartQty =
                cart.find((c) => c.variantId === variant.id)?.quantity ?? 0;
              const remainingStock = Math.max(0, variant.stock - inCartQty);
              const isOutOfStock = remainingStock <= 0;
              const isLowStock = variant.stock <= variant.minStock;
              const inputVal = qtyInputs[variant.id] ?? '1';

              return (
                <article
                  key={variant.id}
                  className="rounded-3xl bg-white p-4 shadow-sm border border-pink-100/90 flex flex-col justify-between gap-3 transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono-num text-xs font-semibold text-[#8B5CF6]">
                          {variant.sku}
                        </p>
                        <h3 className="font-display text-base font-bold text-slate-900 truncate">
                          {variant.name}
                        </h3>
                      </div>
                      <span className="font-mono-num text-base font-extrabold text-[#EC4899] shrink-0">
                        {formatMXN(variant.price)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                      <span>{variant.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>Talla {variant.size}</span>
                      <span aria-hidden="true">·</span>
                      <span>{variant.color}</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-medium tabular-nums ${
                          variant.stock === 0
                            ? 'text-red-600 font-semibold'
                            : isLowStock
                            ? 'text-red-600 font-semibold'
                            : 'text-slate-600'
                        }`}
                      >
                        Stock: {variant.stock} pzas
                        {inCartQty > 0 ? ` (${inCartQty} en carrito)` : ''}
                      </span>
                      {isLowStock && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600 border border-red-200">
                          <AlertCircle className="h-3 w-3" />
                          Stock bajo
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-2">
                      <label htmlFor={`qty-${variant.id}`} className="text-[11px] text-slate-500 mr-1.5">
                        Cant.
                      </label>
                      <input
                        id={`qty-${variant.id}`}
                        type="number"
                        min={1}
                        step={1}
                        max={Math.max(1, remainingStock)}
                        disabled={isOutOfStock}
                        value={inputVal}
                        onChange={(e) => handleQtyChange(variant.id, e.target.value)}
                        className="w-12 min-h-[40px] bg-transparent text-center font-mono-num text-sm font-semibold text-slate-900 focus:outline-none disabled:opacity-50"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => handleAddClick(variant)}
                      className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition-all whitespace-nowrap ${
                        isOutOfStock
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : 'bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] text-white shadow-sm shadow-pink-500/20 hover:opacity-95 active:scale-[0.98]'
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                      <span>{isOutOfStock ? 'Sin stock' : 'Agregar'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Right Column: Client, Cart & Checkout */}
      <aside className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
        {/* Client Selection Card */}
        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <label
              htmlFor="pos-client-select"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <Users className="h-4 w-4 text-[#8B5CF6]" />
              <span>Cliente</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setShowQuickClient((v) => !v);
                setQuickClientError('');
              }}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-xl bg-purple-50 px-3 py-1.5 text-xs font-semibold text-[#8B5CF6] hover:bg-purple-100 transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{showQuickClient ? 'Cancelar' : 'Cliente rápido'}</span>
            </button>
          </div>

          <select
            id="pos-client-select"
            value={selectedClientId}
            onChange={(e) => onSelectClient(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-[#FFF7FB]/60 px-3.5 py-2 text-sm font-medium text-slate-900 focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-200"
          >
            <option value="">Cliente general (5% desde $2,000)</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name} · {client.phone}
                {client.isFrequent ? ` · Frecuente (${client.points} pts)` : ''}
              </option>
            ))}
          </select>

          {selectedClient && (
            <div className="mt-2 flex items-center justify-between text-xs text-slate-600 px-1">
              <span>
                {selectedClient.isFrequent
                  ? 'Cliente frecuente: 5% base · 10% ≥ $800 · 15% ≥ $1,500'
                  : 'Cliente regular: 5% en compras ≥ $2,000'}
              </span>
              {selectedClient.isFrequent && (
                <span className="font-mono-num font-bold text-[#8B5CF6]">
                  {selectedClient.points} pts
                </span>
              )}
            </div>
          )}

          {showQuickClient && (
            <form
              onSubmit={handleCreateQuickClient}
              className="mt-3 rounded-2xl bg-[#FFF7FB] p-3.5 border border-purple-200 space-y-2.5 animate-slide-up"
            >
              <p className="text-xs font-bold text-slate-900">Registro rápido de cliente</p>
              <input
                type="text"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="Nombre completo *"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#8B5CF6] focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="tel"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                  placeholder="Teléfono *"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#8B5CF6] focus:outline-none"
                />
                <input
                  type="email"
                  value={newClientEmail}
                  onChange={(e) => setNewClientEmail(e.target.value)}
                  placeholder="Correo (opcional)"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-[#8B5CF6] focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={newClientFrequent}
                  onChange={(e) => setNewClientFrequent(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#EC4899]"
                />
                <span>Marcar como cliente frecuente (descuentos y puntos)</span>
              </label>
              {quickClientError && (
                <p className="text-xs font-semibold text-red-600">{quickClientError}</p>
              )}
              <button
                type="submit"
                disabled={isCreatingClient}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-bold text-white hover:bg-purple-600 disabled:opacity-60 transition-colors"
              >
                {isCreatingClient && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{isCreatingClient ? 'Guardando...' : 'Guardar y seleccionar'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Cart & Payment Card */}
        <form
          onSubmit={handleCheckoutSubmit}
          className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-[#EC4899]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Carrito de venta
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="min-h-[36px] rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
              >
                Vaciar
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7FB] border border-dashed border-pink-200 p-6 text-center">
              <ShoppingBag className="mx-auto h-9 w-9 text-pink-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">Tu carrito está vacío</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Toca &ldquo;Agregar&rdquo; en cualquier producto para comenzar la venta.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => {
                const variant = products.find((p) => p.id === item.variantId);
                const maxStock = variant?.stock ?? item.quantity;
                const lineSubtotal = Math.round(item.unitPrice * item.quantity * 100) / 100;

                return (
                  <div key={item.variantId} className="py-3 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono-num">{item.sku}</span> · Talla {item.size} ·{' '}
                          {formatMXN(item.unitPrice)} c/u
                        </p>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-slate-900 shrink-0">
                        {formatMXN(lineSubtotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateCartQuantity(item.variantId, item.quantity - 1)}
                          aria-label={`Restar uno de ${item.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-white transition-colors"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-9 text-center font-mono-num text-sm font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateCartQuantity(item.variantId, item.quantity + 1)}
                          disabled={item.quantity >= maxStock}
                          aria-label={`Sumar uno de ${item.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-white disabled:opacity-40 transition-colors"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveFromCart(item.variantId)}
                        aria-label={`Quitar ${item.name} del carrito`}
                        className="min-h-[38px] inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Totals & Discount Breakdown */}
          <div className="rounded-2xl bg-[#FFF7FB] p-3.5 border border-pink-100 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono-num font-semibold text-slate-900">
                {formatMXN(subtotal)}
              </span>
            </div>

            <div className="flex justify-between items-center text-slate-600">
              <span>Descuento ({discountPercent}%)</span>
              <span
                className={`font-mono-num font-semibold ${
                  discountAmount > 0 ? 'text-[#14B8A6]' : 'text-slate-400'
                }`}
              >
                -{formatMXN(discountAmount)}
              </span>
            </div>

            {discountAmount > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 border border-teal-200/70">
                <span>Ahorro aplicado</span>
                <span className="font-mono-num">{formatMXN(discountAmount)}</span>
              </div>
            )}

            <div className="pt-2 border-t border-pink-200/70 flex items-baseline justify-between">
              <span className="font-display text-base font-bold text-slate-900">Total</span>
              <span className="font-mono-num text-2xl font-extrabold text-[#EC4899]">
                {formatMXN(total)}
              </span>
            </div>

            {pointsToEarn > 0 && (
              <div className="flex items-center justify-end gap-1 text-xs font-semibold text-[#8B5CF6]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ganará +{pointsToEarn} puntos por esta compra</span>
              </div>
            )}
          </div>

          {/* Payment Method */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Método de pago
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('efectivo');
                  setCheckoutError('');
                }}
                className={`min-h-[46px] flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition-all ${
                  paymentMethod === 'efectivo'
                    ? 'border-[#14B8A6] bg-teal-50 text-teal-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>Efectivo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('tarjeta');
                  setCheckoutError('');
                }}
                className={`min-h-[46px] flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition-all ${
                  paymentMethod === 'tarjeta'
                    ? 'border-[#8B5CF6] bg-purple-50 text-purple-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>Tarjeta</span>
              </button>
            </div>

            {paymentMethod === 'efectivo' ? (
              <div className="space-y-2.5">
                <div>
                  <label
                    htmlFor="cash-received"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Monto recibido (MXN)
                  </label>
                  <input
                    id="cash-received"
                    type="number"
                    min="0"
                    step="0.50"
                    value={cashReceivedStr}
                    onChange={(e) => {
                      setCashReceivedStr(e.target.value);
                      setCheckoutError('');
                    }}
                    placeholder="0.00"
                    className="w-full min-h-[46px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-base font-bold text-slate-900 focus:border-[#14B8A6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-200"
                  />
                </div>

                {total > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashReceivedStr(total.toFixed(2))}
                      className="min-h-[36px] rounded-xl bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition-colors"
                    >
                      Exacto
                    </button>
                    {[100, 200, 500, 1000].map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => setCashReceivedStr(String(bill))}
                        className="min-h-[36px] rounded-xl bg-slate-100 px-2.5 py-1 font-mono-num text-xs font-semibold text-slate-700 hover:bg-slate-200 transition-colors"
                      >
                        ${bill}
                      </button>
                    ))}
                  </div>
                )}

                {hasValidCashInput && (
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-sm font-bold ${
                      changeAmount >= 0
                        ? 'bg-teal-50 text-teal-900 border border-teal-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    <span>{changeAmount >= 0 ? 'Cambio a entregar' : 'Falta por cubrir'}</span>
                    <span className="font-mono-num text-base">
                      {formatMXN(Math.abs(changeAmount))}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="card-auth-ref"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Referencia de autorización
                </label>
                <input
                  id="card-auth-ref"
                  type="text"
                  value={cardAuthRef}
                  onChange={(e) => {
                    setCardAuthRef(e.target.value);
                    setCheckoutError('');
                  }}
                  placeholder="Ej. AUT-482910"
                  className="w-full min-h-[46px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-semibold text-slate-900 focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-200"
                />
              </div>
            )}
          </div>

          {checkoutError && (
            <div className="flex items-start gap-2 rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{checkoutError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={cart.length === 0 || isSubmittingSale}
            className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] via-[#8B5CF6] to-[#FB923C] px-5 py-3 text-base font-extrabold text-white shadow-lg shadow-pink-500/25 hover:opacity-95 active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition-all"
          >
            {isSubmittingSale && <Loader2 className="h-5 w-5 animate-spin" />}
            <span>
              {isSubmittingSale
                ? 'Procesando venta...'
                : `Confirmar venta · ${formatMXN(total)}`}
            </span>
          </button>
        </form>
      </aside>
    </div>
  );
}
