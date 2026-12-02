import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  DollarSign,
  Loader2,
  Receipt,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { ProductVariant, Sale } from '../types';
import {
  formatDateTime,
  formatMXN,
  getLast7Days,
  getLocalDayKey,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface ReportsTabProps {
  products: ProductVariant[];
  sales: Sale[];
  onPreviewReceipt: (sale: Sale) => void;
  onResetDemoData: () => Promise<void>;
}

export function ReportsTab({
  products,
  sales,
  onPreviewReceipt,
  onResetDemoData,
}: ReportsTabProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const metrics = useMemo(() => {
    const todayKey = getLocalDayKey(new Date());
    let todayAmount = 0;
    let todayCount = 0;
    let totalAmount = 0;

    for (const sale of sales) {
      totalAmount += sale.total;
      const saleDayKey = getLocalDayKey(new Date(sale.createdAt));
      if (saleDayKey === todayKey) {
        todayAmount += sale.total;
        todayCount += 1;
      }
    }

    const averageTicket = sales.length > 0 ? totalAmount / sales.length : 0;
    const lowStockCount = products.filter((p) => p.stock <= p.minStock).length;

    return {
      todayAmount,
      todayCount,
      totalAmount,
      totalCount: sales.length,
      averageTicket,
      lowStockCount,
    };
  }, [sales, products]);

  const dailyChart = useMemo(() => {
    const days = getLast7Days();
    const totalsByDay = new Map<string, number>();

    for (const sale of sales) {
      const key = getLocalDayKey(new Date(sale.createdAt));
      totalsByDay.set(key, (totalsByDay.get(key) ?? 0) + sale.total);
    }

    const rows = days.map((d) => ({
      ...d,
      amount: Math.round((totalsByDay.get(d.key) ?? 0) * 100) / 100,
    }));

    const maxAmount = Math.max(...rows.map((r) => r.amount), 100);
    return { rows, maxAmount };
  }, [sales]);

  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { sku: string; name: string; units: number; revenue: number }
    >();

    for (const sale of sales) {
      for (const item of sale.items) {
        const existing = map.get(item.sku);
        if (existing) {
          existing.units += item.quantity;
          existing.revenue += item.subtotal;
        } else {
          map.set(item.sku, {
            sku: item.sku,
            name: item.name,
            units: item.quantity,
            revenue: item.subtotal,
          });
        }
      }
    }

    return Array.from(map.values())
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
      .slice(0, 5);
  }, [sales]);

  const recentSales = useMemo(() => sales.slice(0, 10), [sales]);

  return (
    <div className="space-y-5">
      {/* Header with Reset Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Reportes y resumen
          </h2>
          <p className="text-xs text-slate-500">
            Métricas en tiempo real calculadas desde tu base de datos
          </p>
        </div>

        <button
          type="button"
          disabled={isResetting}
          onClick={() => setConfirmResetOpen(true)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-60 transition-colors whitespace-nowrap"
        >
          {isResetting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RotateCcw className="h-4 w-4" />
          )}
          <span>{isResetting ? 'Restableciendo...' : 'Restablecer datos de ejemplo'}</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Ventas de hoy</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-50 text-[#EC4899]">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-mono-num text-2xl font-extrabold text-slate-900">
            {formatMXN(metrics.todayAmount)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums">
            {metrics.todayCount} {metrics.todayCount === 1 ? 'venta registrada' : 'ventas registradas'}
          </p>
        </div>

        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Ventas totales</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#14B8A6]">
              <DollarSign className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-mono-num text-2xl font-extrabold text-slate-900">
            {formatMXN(metrics.totalAmount)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums">
            {metrics.totalCount} {metrics.totalCount === 1 ? 'ticket emitido' : 'tickets emitidos'}
          </p>
        </div>

        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Ticket promedio</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-[#8B5CF6]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-mono-num text-2xl font-extrabold text-slate-900">
            {formatMXN(metrics.averageTicket)}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Promedio por compra
          </p>
        </div>

        <div className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">Stock bajo</span>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                metrics.lowStockCount > 0
                  ? 'bg-red-50 text-red-500'
                  : 'bg-teal-50 text-[#14B8A6]'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-2 font-mono-num text-2xl font-extrabold ${
              metrics.lowStockCount > 0 ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {metrics.lowStockCount}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            {metrics.lowStockCount === 1 ? 'variante por surtir' : 'variantes por surtir'}
          </p>
        </div>
      </div>

      {/* 7-Day Bar Chart + Top 5 Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Simple Tailwind Div Bar Chart */}
        <section className="lg:col-span-7 rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-[#EC4899]" />
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Ventas de los últimos 7 días
                </h3>
                <p className="text-xs text-slate-500">Total diario vendido en MXN</p>
              </div>
            </div>
          </div>

          <div className="mt-2 h-56 flex items-end justify-between gap-2 sm:gap-3 pt-6 pb-1 border-b border-slate-100">
            {dailyChart.rows.map((day, idx) => {
              const heightPercent =
                day.amount > 0
                  ? Math.max(10, Math.round((day.amount / dailyChart.maxAmount) * 100))
                  : 4;
              const isToday = idx === dailyChart.rows.length - 1;

              return (
                <div
                  key={day.key}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                  title={`${day.fullLabel}: ${formatMXN(day.amount)}`}
                >
                  <span className="font-mono-num text-[10px] sm:text-[11px] font-bold text-slate-600 truncate max-w-full">
                    {day.amount > 0 ? `$${Math.round(day.amount)}` : '$0'}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-xl transition-all duration-300 ${
                        day.amount === 0
                          ? 'bg-slate-100'
                          : isToday
                          ? 'bg-gradient-to-t from-[#EC4899] to-[#FB923C] shadow-sm shadow-pink-500/20'
                          : 'bg-gradient-to-t from-[#8B5CF6] to-[#EC4899]/80 group-hover:opacity-90'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 sm:gap-3">
            {dailyChart.rows.map((day, idx) => {
              const isToday = idx === dailyChart.rows.length - 1;
              return (
                <div key={day.key} className="flex-1 text-center">
                  <span
                    className={`text-[11px] sm:text-xs font-semibold ${
                      isToday ? 'text-[#EC4899] font-bold' : 'text-slate-500'
                    }`}
                  >
                    {isToday ? 'Hoy' : day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top 5 Products */}
        <section className="lg:col-span-5 rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
          <div className="flex items-center gap-2 mb-4">
            <Award className="h-5 w-5 text-[#FB923C]" />
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Top 5 más vendidos
              </h3>
              <p className="text-xs text-slate-500">Por cantidad de piezas vendidas</p>
            </div>
          </div>

          {topProducts.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7FB] border border-dashed border-pink-200 p-6 text-center">
              <Award className="mx-auto h-9 w-9 text-pink-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">Sin datos de ventas</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Realiza ventas para ver tus productos estrella aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((item, idx) => (
                <div
                  key={item.sku}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFF7FB] px-3.5 py-2.5 border border-pink-100/80"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-mono-num text-xs font-extrabold ${
                        idx === 0
                          ? 'bg-[#EC4899] text-white'
                          : idx === 1
                          ? 'bg-[#8B5CF6] text-white'
                          : idx === 2
                          ? 'bg-[#FB923C] text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="font-mono-num text-[11px] text-slate-500">{item.sku}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-extrabold text-slate-900">
                      {item.units} pzas
                    </p>
                    <p className="font-mono-num text-[11px] font-semibold text-[#14B8A6]">
                      {formatMXN(item.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Sales */}
      <section className="rounded-3xl bg-white p-4 sm:p-5 shadow-sm border border-pink-100">
        <div className="flex items-center gap-2 mb-4">
          <Receipt className="h-5 w-5 text-[#8B5CF6]" />
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Últimas ventas
            </h3>
            <p className="text-xs text-slate-500">Toca un ticket para ver o reimprimir el comprobante</p>
          </div>
        </div>

        {recentSales.length === 0 ? (
          <div className="rounded-2xl bg-[#FFF7FB] border border-dashed border-pink-200 p-8 text-center">
            <Receipt className="mx-auto h-10 w-10 text-pink-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">Aún no hay ventas</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Cuando confirmes tu primera venta en Vender aparecerá en esta lista.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentSales.map((sale) => (
              <div
                key={sale.id}
                className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono-num text-xs font-bold text-[#8B5CF6]">
                      {sale.folio}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{sale.clientName}</span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs text-slate-500 capitalize">{sale.paymentMethod}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {formatDateTime(sale.createdAt)} · {sale.items.reduce((s, i) => s + i.quantity, 0)}{' '}
                    artículos
                    {sale.discountPercent > 0 ? ` · Descuento ${sale.discountPercent}%` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span className="font-mono-num text-base font-extrabold text-[#EC4899]">
                    {formatMXN(sale.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPreviewReceipt(sale)}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-pink-50 hover:text-[#EC4899] hover:border-pink-200 transition-colors whitespace-nowrap"
                  >
                    Ver ticket
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        danger
        title="Restablecer datos de ejemplo"
        message="Se reemplazarán los productos, clientes, ventas y movimientos actuales por los datos iniciales de ejemplo de ModaFácil. ¿Deseas continuar?"
        confirmLabel="Sí, restablecer"
        cancelLabel="Cancelar"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          setConfirmResetOpen(false);
          setIsResetting(true);
          try {
            await onResetDemoData();
          } finally {
            setIsResetting(false);
          }
        }}
      />
    </div>
  );
}
