import { FormEvent, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Category, ProductVariant } from '../types';
import { formatMXN } from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface CatalogTabProps {
  products: ProductVariant[];
  onCreateVariant: (variant: Omit<ProductVariant, 'id' | 'productId'>) => Promise<boolean>;
  onUpdateVariant: (originalSku: string, variant: ProductVariant) => Promise<boolean>;
  onDeleteVariant: (sku: string) => Promise<void>;
}

interface VariantFormState {
  sku: string;
  name: string;
  category: Category;
  size: string;
  color: string;
  price: string;
  stock: string;
  minStock: string;
}

const EMPTY_FORM: VariantFormState = {
  sku: '',
  name: '',
  category: 'Ropa',
  size: '',
  color: '',
  price: '',
  stock: '0',
  minStock: '3',
};

export function CatalogTab({
  products,
  onCreateVariant,
  onUpdateVariant,
  onDeleteVariant,
}: CatalogTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todas' | Category>('Todas');
  const [sizeFilter, setSizeFilter] = useState('Todas');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [form, setForm] = useState<VariantFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ProductVariant | null>(null);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.size.trim()) set.add(p.size.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Todas' && p.category !== categoryFilter) return false;
      if (sizeFilter !== 'Todas' && p.size !== sizeFilter) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.color.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, sizeFilter]);

  const openAddModal = () => {
    setEditingVariant(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (variant: ProductVariant) => {
    setEditingVariant(variant);
    setForm({
      sku: variant.sku,
      name: variant.name,
      category: variant.category,
      size: variant.size,
      color: variant.color,
      price: String(variant.price),
      stock: String(variant.stock),
      minStock: String(variant.minStock),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');

    const sku = form.sku.trim().toUpperCase();
    const name = form.name.trim();
    const size = form.size.trim();
    const color = form.color.trim();
    const price = Number(form.price);
    const stock = Number(form.stock);
    const minStock = Number(form.minStock);

    if (!sku) {
      setFormError('El SKU es obligatorio.');
      return;
    }
    const duplicate = products.some(
      (p) => p.sku.trim().toUpperCase() === sku && p.sku !== editingVariant?.sku
    );
    if (duplicate) {
      setFormError(`Ya existe una variante con el SKU ${sku}. Usa un SKU único.`);
      return;
    }
    if (!name) {
      setFormError('El nombre del modelo es obligatorio.');
      return;
    }
    if (!size) {
      setFormError('La talla es obligatoria (ej. M, 26, Única).');
      return;
    }
    if (!color) {
      setFormError('El color es obligatorio.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError('El precio debe ser mayor a $0.00.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFormError('El stock debe ser un número entero mayor o igual a 0.');
      return;
    }
    if (!Number.isInteger(minStock) || minStock < 0) {
      setFormError('El stock mínimo debe ser un número entero mayor o igual a 0.');
      return;
    }

    const payload = {
      sku,
      name,
      category: form.category,
      size,
      color,
      price: Math.round(price * 100) / 100,
      stock,
      minStock,
    };

    setIsSaving(true);
    try {
      const ok = editingVariant
        ? await onUpdateVariant(editingVariant.sku, {
            id: sku,
            productId: editingVariant.productId,
            ...payload,
          })
        : await onCreateVariant(payload);

      if (ok) {
        setModalOpen(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Catálogo de variantes
            </h2>
            <p className="text-xs text-slate-500">
              Administra modelos, tallas, colores y precios de tu tienda
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva variante</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-6 relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por SKU, nombre o color..."
              aria-label="Buscar en catálogo"
              className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-[#FFF7FB]/60 pl-10 pr-9 text-sm text-slate-900 focus:border-[#EC4899] focus:bg-white focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filtrar por categoría"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'Todas' | Category)}
              className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-[#FFF7FB]/60 px-3 text-sm font-medium text-slate-800 focus:border-[#EC4899] focus:bg-white focus:outline-none"
            >
              <option value="Todas">Todas las categorías</option>
              <option value="Ropa">Ropa</option>
              <option value="Calzado">Calzado</option>
              <option value="Accesorio">Accesorio</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              aria-label="Filtrar por talla"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-[#FFF7FB]/60 px-3 text-sm font-medium text-slate-800 focus:border-[#EC4899] focus:bg-white focus:outline-none"
            >
              <option value="Todas">Todas las tallas</option>
              {availableSizes.map((s) => (
                <option key={s} value={s}>
                  Talla {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm border border-pink-100">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-[#8B5CF6]">
            <Package className="h-7 w-7" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-slate-900">
            No hay variantes para mostrar
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Agrega una nueva variante o ajusta los filtros de búsqueda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredProducts.map((variant) => {
            const isLowStock = variant.stock <= variant.minStock;
            return (
              <article
                key={variant.id}
                className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100/90 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono-num text-xs font-bold text-[#8B5CF6]">
                      {variant.sku}
                    </span>
                    {isLowStock && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-600 border border-red-200">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Stock bajo
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                    {variant.name}
                  </h3>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                    <span>{variant.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Talla {variant.size}</span>
                    <span aria-hidden="true">·</span>
                    <span>{variant.color}</span>
                  </div>

                  <div className="mt-4 flex items-end justify-between border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[11px] text-slate-500">Precio</p>
                      <p className="font-mono-num text-xl font-extrabold text-[#EC4899]">
                        {formatMXN(variant.price)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">Stock actual</p>
                      <p
                        className={`font-mono-num text-base font-bold ${
                          isLowStock ? 'text-red-600' : 'text-slate-900'
                        }`}
                      >
                        {variant.stock}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          (mín. {variant.minStock})
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(variant)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-purple-50 hover:text-[#8B5CF6] hover:border-purple-200 transition-colors"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(variant)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-100 bg-red-50/70 px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-100 transition-colors"
                    aria-label={`Eliminar ${variant.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="variant-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <div className="animate-scale-pop w-full max-w-lg rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-pink-100 my-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <h3 id="variant-modal-title" className="font-display text-lg font-bold text-slate-900">
                {editingVariant ? 'Editar variante' : 'Agregar nueva variante'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar formulario"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SKU único *
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Ej. MF-013"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono-num text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Categoría *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                  >
                    <option value="Ropa">Ropa</option>
                    <option value="Calzado">Calzado</option>
                    <option value="Accesorio">Accesorio</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre del modelo *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej. Chamarra de mezclilla"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Talla *
                  </label>
                  <input
                    type="text"
                    value={form.size}
                    onChange={(e) => setForm({ ...form, size: e.target.value })}
                    placeholder="Ej. M, 25, Única"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Color *
                  </label>
                  <input
                    type="text"
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Ej. Rosa pastel"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Precio (MXN) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="249.50"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono-num text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono-num text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mínimo *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.minStock}
                    onChange={(e) => setForm({ ...form, minStock: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono-num text-sm focus:border-[#EC4899] focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:opacity-95 disabled:opacity-60"
                >
                  {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {isSaving
                      ? 'Guardando...'
                      : editingVariant
                      ? 'Guardar cambios'
                      : 'Agregar al catálogo'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        danger
        title="Eliminar variante"
        message={
          deleteTarget
            ? `¿Seguro que deseas eliminar "${deleteTarget.name}" (${deleteTarget.sku}) del catálogo? Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Sí, eliminar"
        cancelLabel="Cancelar"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            const sku = deleteTarget.sku;
            setDeleteTarget(null);
            void onDeleteVariant(sku);
          }
        }}
      />
    </div>
  );
}
