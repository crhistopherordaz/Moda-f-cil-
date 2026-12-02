import { FormEvent, useMemo, useState } from 'react';
import {
  Award,
  Edit3,
  History,
  Loader2,
  Mail,
  Phone,
  Receipt,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Client, Sale } from '../types';
import { formatDateTime, formatMXN } from '../utils/format';

interface ClientsTabProps {
  clients: Client[];
  sales: Sale[];
  onCreateClient: (data: {
    name: string;
    phone: string;
    email?: string;
    isFrequent: boolean;
    points: number;
  }) => Promise<boolean>;
  onUpdateClient: (client: Client) => Promise<boolean>;
}

interface ClientFormState {
  name: string;
  phone: string;
  email: string;
  isFrequent: boolean;
  points: string;
}

const EMPTY_CLIENT_FORM: ClientFormState = {
  name: '',
  phone: '',
  email: '',
  isFrequent: false,
  points: '0',
};

export function ClientsTab({
  clients,
  sales,
  onCreateClient,
  onUpdateClient,
}: ClientsTabProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [historyClient, setHistoryClient] = useState<Client | null>(null);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const salesByClientId = useMemo(() => {
    const map = new Map<string, Sale[]>();
    for (const sale of sales) {
      if (!sale.clientId) continue;
      const list = map.get(sale.clientId) ?? [];
      list.push(sale);
      map.set(sale.clientId, list);
    }
    return map;
  }, [sales]);

  const openAddModal = () => {
    setEditingClient(null);
    setForm(EMPTY_CLIENT_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setForm({
      name: client.name,
      phone: client.phone,
      email: client.email ?? '',
      isFrequent: client.isFrequent,
      points: String(client.points),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');

    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim();
    const points = Number(form.points);

    if (!name) {
      setFormError('El nombre del cliente es obligatorio.');
      return;
    }
    if (!phone) {
      setFormError('El teléfono es obligatorio.');
      return;
    }
    if (!Number.isInteger(points) || points < 0) {
      setFormError('Los puntos deben ser un número entero mayor o igual a 0.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingClient) {
        const ok = await onUpdateClient({
          ...editingClient,
          name,
          phone,
          email,
          isFrequent: form.isFrequent,
          points,
        });
        if (ok) setModalOpen(false);
      } else {
        const ok = await onCreateClient({
          name,
          phone,
          email,
          isFrequent: form.isFrequent,
          points,
        });
        if (ok) setModalOpen(false);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const historySales = historyClient ? salesByClientId.get(historyClient.id) ?? [] : [];

  return (
    <div className="space-y-4">
      {/* Header & Search */}
      <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Clientes y lealtad
            </h2>
            <p className="text-xs text-slate-500">
              Clientes frecuentes obtienen hasta 15% de descuento y 1 punto por cada $100
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" />
            <span>Nuevo cliente</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, teléfono o correo..."
            aria-label="Buscar clientes"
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
      </div>

      {/* Client Cards */}
      {filteredClients.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm border border-pink-100">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-[#8B5CF6]">
            <Users className="h-7 w-7" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-slate-900">
            Sin clientes encontrados
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Registra un cliente nuevo o intenta con otro término de búsqueda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredClients.map((client) => {
            const clientSales = salesByClientId.get(client.id) ?? [];
            const totalSpent = clientSales.reduce((acc, s) => acc + s.total, 0);

            return (
              <article
                key={client.id}
                className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100/90 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {client.name}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 mt-0.5">
                        {client.isFrequent ? 'Cliente frecuente' : 'Cliente regular'}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="inline-flex items-center gap-1 font-mono-num text-sm font-extrabold text-[#8B5CF6]">
                        <Award className="h-4 w-4" />
                        {client.points} pts
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono-num">{client.phone}</span>
                    </div>
                    {client.email && (
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{client.email}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      {clientSales.length}{' '}
                      {clientSales.length === 1 ? 'compra' : 'compras'}
                    </span>
                    <span className="font-mono-num font-bold text-slate-900">
                      Acumulado: {formatMXN(totalSpent)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHistoryClient(client)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-pink-50 px-3 py-2 text-xs font-bold text-[#EC4899] hover:bg-pink-100 transition-colors"
                  >
                    <History className="h-4 w-4" />
                    <span>Historial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(client)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>Editar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Client Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <div className="animate-scale-pop w-full max-w-md rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-pink-100 my-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <h3 id="client-modal-title" className="font-display text-lg font-bold text-slate-900">
                {editingClient ? 'Editar cliente' : 'Registrar cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Cerrar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej. Ana Laura García"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Teléfono *
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Ej. 55 1234 5678"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 font-mono-num text-sm focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo electrónico (opcional)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="ana@correo.mx"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={form.isFrequent}
                    onChange={(e) => setForm({ ...form, isFrequent: e.target.checked })}
                    className="h-5 w-5 rounded accent-[#EC4899]"
                  />
                  <span>Cliente frecuente</span>
                </label>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Puntos acumulados
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.points}
                    onChange={(e) => setForm({ ...form, points: e.target.value })}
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
                      : editingClient
                      ? 'Guardar cambios'
                      : 'Registrar cliente'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Purchase History Modal */}
      {historyClient && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
        >
          <div className="animate-scale-pop w-full max-w-lg rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-pink-100 my-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 id="history-modal-title" className="font-display text-lg font-bold text-slate-900">
                  Historial de {historyClient.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {historyClient.phone} · {historyClient.points} puntos acumulados
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryClient(null)}
                aria-label="Cerrar historial"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 max-h-[60vh] overflow-y-auto space-y-3 pr-1">
              {historySales.length === 0 ? (
                <div className="rounded-2xl bg-[#FFF7FB] border border-dashed border-pink-200 p-8 text-center">
                  <Receipt className="mx-auto h-9 w-9 text-pink-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    Sin compras registradas aún
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cuando selecciones a este cliente en Vender, sus tickets aparecerán aquí.
                  </p>
                </div>
              ) : (
                historySales.map((sale) => (
                  <div
                    key={sale.id}
                    className="rounded-2xl border border-slate-200/80 bg-[#FFF7FB]/50 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#8B5CF6]">
                        {sale.folio}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(sale.createdAt)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-700">
                      {sale.items.map((item) => (
                        <div key={item.variantId} className="flex justify-between gap-2">
                          <span className="truncate">
                            {item.quantity} × {item.name} ({item.size})
                          </span>
                          <span className="font-mono-num shrink-0">
                            {formatMXN(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-pink-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500 capitalize">
                        Pago: {sale.paymentMethod}
                        {sale.discountPercent > 0 ? ` · Desc. ${sale.discountPercent}%` : ''}
                      </span>
                      <div className="text-right">
                        <span className="font-mono-num text-sm font-extrabold text-[#EC4899]">
                          {formatMXN(sale.total)}
                        </span>
                        {sale.pointsEarned > 0 && (
                          <span className="ml-2 font-mono-num text-[11px] font-bold text-[#8B5CF6]">
                            +{sale.pointsEarned} pts
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryClient(null)}
                className="min-h-[44px] rounded-2xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
