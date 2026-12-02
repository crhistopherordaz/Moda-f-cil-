import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  ClipboardList,
  Loader2,
  PackagePlus,
  RefreshCw,
} from 'lucide-react';
import { InventoryMovement, MovementType, ProductVariant } from '../types';
import { formatDateTime } from '../utils/format';

interface InventoryTabProps {
  products: ProductVariant[];
  movements: InventoryMovement[];
  onRegisterEntry: (params: {
    variantId: string;
    quantity: number;
    supplier: string;
  }) => Promise<boolean>;
  onRegisterAdjustment: (params: {
    variantId: string;
    newStock: number;
    reason: string;
  }) => Promise<boolean>;
  onNotifyError: (title: string, description?: string) => void;
}

export function InventoryTab({
  products,
  movements,
  onRegisterEntry,
  onRegisterAdjustment,
  onNotifyError,
}: InventoryTabProps) {
  const [actionMode, setActionMode] = useState<'entrada' | 'ajuste'>('entrada');
  const [movementFilter, setMovementFilter] = useState<'todos' | MovementType>('todos');

  // Entry form
  const [entryVariantId, setEntryVariantId] = useState(products[0]?.id ?? '');
  const [entryQty, setEntryQty] = useState('');
  const [entrySupplier, setEntrySupplier] = useState('');
  const [entryError, setEntryError] = useState('');
  const [isSubmittingEntry, setIsSubmittingEntry] = useState(false);
  const entryQtyInputRef = useRef<HTMLInputElement | null>(null);

  // Adjustment form
  const [adjVariantId, setAdjVariantId] = useState(products[0]?.id ?? '');
  const [adjNewStock, setAdjNewStock] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjError, setAdjError] = useState('');
  const [isSubmittingAdj, setIsSubmittingAdj] = useState(false);

  const resolvedEntryVariantId = useMemo(
    () => (products.some((p) => p.id === entryVariantId) ? entryVariantId : products[0]?.id ?? ''),
    [products, entryVariantId]
  );

  const resolvedAdjVariantId = useMemo(
    () => (products.some((p) => p.id === adjVariantId) ? adjVariantId : products[0]?.id ?? ''),
    [products, adjVariantId]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.minStock),
    [products]
  );

  const selectedAdjProduct = useMemo(
    () => products.find((p) => p.id === resolvedAdjVariantId) ?? null,
    [products, resolvedAdjVariantId]
  );

  const filteredMovements = useMemo(() => {
    if (movementFilter === 'todos') return movements;
    return movements.filter((m) => m.type === movementFilter);
  }, [movements, movementFilter]);

  const handleQuickRestock = (variantId: string) => {
    setActionMode('entrada');
    setEntryVariantId(variantId);
    setEntryError('');
    setTimeout(() => {
      entryQtyInputRef.current?.focus();
    }, 60);
  };

  const handleEntrySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingEntry) return;
    setEntryError('');

    if (!resolvedEntryVariantId) {
      setEntryError('Selecciona un SKU del catálogo.');
      return;
    }

    const qtyNum = Number(entryQty);
    if (entryQty.trim() === '' || !Number.isInteger(qtyNum) || qtyNum <= 0) {
      const msg = 'La cantidad recibida debe ser un número entero mayor a 0. Por favor corrígela.';
      setEntryError(msg);
      onNotifyError('Cantidad inválida', msg);
      setEntryQty('');
      entryQtyInputRef.current?.focus();
      return;
    }

    const supplier = entrySupplier.trim();
    if (!supplier) {
      setEntryError('Escribe el nombre del proveedor.');
      return;
    }

    setIsSubmittingEntry(true);
    try {
      const ok = await onRegisterEntry({
        variantId: resolvedEntryVariantId,
        quantity: qtyNum,
        supplier,
      });

      if (ok) {
        setEntryQty('');
        setEntrySupplier('');
        setEntryError('');
      }
    } finally {
      setIsSubmittingEntry(false);
    }
  };

  const handleAdjustmentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingAdj) return;
    setAdjError('');

    if (!resolvedAdjVariantId) {
      setAdjError('Selecciona un SKU del catálogo.');
      return;
    }

    const stockNum = Number(adjNewStock);
    if (adjNewStock.trim() === '' || !Number.isInteger(stockNum) || stockNum < 0) {
      const msg = 'La nueva cantidad debe ser un número entero mayor o igual a 0 (nunca negativo).';
      setAdjError(msg);
      onNotifyError('Stock inválido', msg);
      return;
    }

    const reason = adjReason.trim();
    if (!reason) {
      setAdjError('El motivo del ajuste es obligatorio.');
      return;
    }

    setIsSubmittingAdj(true);
    try {
      const ok = await onRegisterAdjustment({
        variantId: resolvedAdjVariantId,
        newStock: stockNum,
        reason,
      });

      if (ok) {
        setAdjNewStock('');
        setAdjReason('');
        setAdjError('');
      }
    } finally {
      setIsSubmittingAdj(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Restock Alerts Panel */}
      <section className="rounded-3xl bg-red-50/90 border border-red-200 p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-100 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-red-950">
                Alertas de reposición ({lowStockProducts.length})
              </h2>
              <p className="text-xs text-red-700">
                Productos con stock igual o menor al mínimo configurado
              </p>
            </div>
          </div>
        </div>

        {lowStockProducts.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white/80 p-3.5 text-sm font-medium text-teal-800 border border-teal-200">
            Todo tu inventario está por encima del stock mínimo.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {lowStockProducts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3 border border-red-200/80"
              >
                <div className="min-w-0">
                  <p className="font-mono-num text-xs font-bold text-red-600">{item.sku}</p>
                  <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                  <p className="text-xs text-slate-600 font-mono-num">
                    Stock: <strong className="text-red-600">{item.stock}</strong> / mín. {item.minStock}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickRestock(item.id)}
                  className="min-h-[40px] shrink-0 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  Surtir
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Operations Form */}
        <section className="lg:col-span-5 rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#FFF7FB] border border-pink-100">
            <button
              type="button"
              onClick={() => setActionMode('entrada')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                actionMode === 'entrada'
                  ? 'bg-[#14B8A6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PackagePlus className="h-4 w-4" />
              <span>Entrada</span>
            </button>
            <button
              type="button"
              onClick={() => setActionMode('ajuste')}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                actionMode === 'ajuste'
                  ? 'bg-[#8B5CF6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RefreshCw className="h-4 w-4" />
              <span>Ajuste</span>
            </button>
          </div>

          {actionMode === 'entrada' ? (
            <form onSubmit={handleEntrySubmit} className="space-y-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Registrar entrada de mercancía
                </h3>
                <p className="text-xs text-slate-500">
                  Suma unidades nuevas recibidas de tu proveedor
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Producto (SKU) *
                </label>
                <select
                  value={resolvedEntryVariantId}
                  onChange={(e) => setEntryVariantId(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-[#14B8A6] focus:bg-white focus:outline-none"
                >
                  {products.length === 0 && <option value="">Sin productos</option>}
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name} ({p.size}) · Stock: {p.stock}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cantidad recibida *
                </label>
                <input
                  ref={entryQtyInputRef}
                  type="number"
                  min="1"
                  step="1"
                  value={entryQty}
                  onChange={(e) => {
                    setEntryQty(e.target.value);
                    setEntryError('');
                  }}
                  placeholder="Ej. 10"
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 focus:border-[#14B8A6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Proveedor *
                </label>
                <input
                  type="text"
                  value={entrySupplier}
                  onChange={(e) => {
                    setEntrySupplier(e.target.value);
                    setEntryError('');
                  }}
                  placeholder="Ej. Textil Guadalajara"
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#14B8A6] focus:bg-white focus:outline-none"
                />
              </div>

              {entryError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {entryError}
                </div>
              )}

              <button
                type="submit"
                disabled={products.length === 0 || isSubmittingEntry}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#14B8A6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-500/20 hover:bg-teal-600 disabled:opacity-45 transition-all"
              >
                {isSubmittingEntry && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSubmittingEntry ? 'Guardando...' : 'Registrar entrada'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdjustmentSubmit} className="space-y-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Registrar ajuste de stock
                </h3>
                <p className="text-xs text-slate-500">
                  Corrige existencias por conteo físico, merma o devolución
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Producto (SKU) *
                </label>
                <select
                  value={resolvedAdjVariantId}
                  onChange={(e) => setAdjVariantId(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
                >
                  {products.length === 0 && <option value="">Sin productos</option>}
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} · {p.name} ({p.size}) · Stock actual: {p.stock}
                    </option>
                  ))}
                </select>
              </div>

              {selectedAdjProduct && (
                <div className="rounded-xl bg-purple-50 px-3 py-2 text-xs font-medium text-purple-900">
                  Stock actual registrado:{' '}
                  <strong className="font-mono-num">{selectedAdjProduct.stock} unidades</strong>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nueva cantidad en stock *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={adjNewStock}
                  onChange={(e) => {
                    setAdjNewStock(e.target.value);
                    setAdjError('');
                  }}
                  placeholder="Ej. 5"
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo obligatorio *
                </label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => {
                    setAdjReason(e.target.value);
                    setAdjError('');
                  }}
                  placeholder="Ej. Conteo físico mensual / prenda dañada"
                  className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-[#8B5CF6] focus:bg-white focus:outline-none"
                />
              </div>

              {adjError && (
                <div className="rounded-2xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {adjError}
                </div>
              )}

              <button
                type="submit"
                disabled={products.length === 0 || isSubmittingAdj}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-purple-500/20 hover:bg-purple-600 disabled:opacity-45 transition-all"
              >
                {isSubmittingAdj && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSubmittingAdj ? 'Guardando...' : 'Guardar ajuste'}</span>
              </button>
            </form>
          )}
        </section>

        {/* Movement History */}
        <section className="lg:col-span-7 rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#EC4899]" />
              <h3 className="font-display text-lg font-bold text-slate-900">
                Historial de movimientos
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'todos', label: 'Todos' },
                  { id: 'entrada', label: 'Entradas' },
                  { id: 'salida', label: 'Salidas' },
                  { id: 'ajuste', label: 'Ajustes' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMovementFilter(tab.id)}
                  className={`min-h-[36px] rounded-xl px-3 py-1 text-xs font-semibold transition-colors ${
                    movementFilter === tab.id
                      ? 'bg-[#EC4899] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-pink-50 hover:text-[#EC4899]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7FB] border border-dashed border-pink-200 p-8 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-pink-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Aún no hay movimientos registrados
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Las ventas, entradas y ajustes aparecerán aquí con fecha y SKU.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto pr-1">
              {filteredMovements.map((mov) => {
                const isEntrada = mov.type === 'entrada';
                const isSalida = mov.type === 'salida';
                const typeLabel = isEntrada
                  ? 'Entrada'
                  : isSalida
                  ? 'Salida por venta'
                  : 'Ajuste';

                return (
                  <div
                    key={mov.id}
                    className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isEntrada
                            ? 'bg-teal-50 text-[#14B8A6]'
                            : isSalida
                            ? 'bg-pink-50 text-[#EC4899]'
                            : 'bg-purple-50 text-[#8B5CF6]'
                        }`}
                      >
                        {isEntrada ? (
                          <ArrowUpCircle className="h-5 w-5" />
                        ) : isSalida ? (
                          <ArrowDownCircle className="h-5 w-5" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono-num text-xs font-bold text-slate-800">
                            {mov.sku}
                          </span>
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {mov.productName}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {typeLabel} · {mov.note}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {formatDateTime(mov.createdAt)}
                          {mov.newStock !== undefined && (
                            <>
                              {' · Stock final: '}
                              <span className="font-mono-num font-semibold text-slate-600">
                                {mov.newStock}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-mono-num text-sm font-extrabold shrink-0 ${
                        mov.quantityDelta > 0
                          ? 'text-[#14B8A6]'
                          : mov.quantityDelta < 0
                          ? 'text-[#EC4899]'
                          : 'text-slate-500'
                      }`}
                    >
                      {mov.quantityDelta > 0 ? `+${mov.quantityDelta}` : mov.quantityDelta}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
