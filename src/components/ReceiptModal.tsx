import { AlertTriangle, CheckCircle2, Plus, Printer, ShoppingBag, X } from 'lucide-react';
import { ProductVariant, Sale } from '../types';
import { formatDateTime, formatMXN } from '../utils/format';

interface ReceiptModalProps {
  sale: Sale | null;
  lowStockAlerts?: ProductVariant[];
  onNewSale: () => void;
  onClose: () => void;
  isReprint?: boolean;
}

export function ReceiptModal({
  sale,
  lowStockAlerts = [],
  onNewSale,
  onClose,
  isReprint = false,
}: ReceiptModalProps) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div className="animate-scale-pop w-full max-w-md rounded-3xl bg-white shadow-2xl border border-pink-100 overflow-hidden my-auto">
        <div className="no-print flex items-center justify-between px-5 py-4 bg-gradient-to-r from-teal-500 to-emerald-500 text-white">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-6 w-6 shrink-0" />
            <div>
              <h2 id="receipt-title" className="font-display text-base font-bold">
                {isReprint ? `Ticket ${sale.folio}` : '¡Venta registrada!'}
              </h2>
              <p className="text-xs text-teal-50">Comprobante listo para entregar o imprimir</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ticket"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white/90 hover:bg-white/15 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {lowStockAlerts.length > 0 && (
          <div className="no-print mx-5 mt-4 rounded-2xl bg-red-50 border border-red-200 p-3.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
              <div className="text-xs text-red-900">
                <p className="font-bold">Alerta de reposición</p>
                <p className="mt-0.5 text-red-700">
                  Quedaron con stock bajo:{' '}
                  {lowStockAlerts.map((v) => `${v.name} (${v.sku}: ${v.stock} pzas)`).join(', ')}.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="p-5 max-h-[60vh] overflow-y-auto">
          <div
            id="printable-receipt"
            className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 text-slate-900"
          >
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <div className="inline-flex items-center justify-center gap-1.5 text-lg font-extrabold text-slate-900">
                <ShoppingBag className="h-4 w-4 text-[#EC4899]" />
                <span>ModaFácil</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">Ropa, Calzado y Accesorios</p>
              <p className="font-mono-num text-xs font-semibold text-slate-800 mt-2">
                Folio: {sale.folio}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(sale.createdAt)}</p>
            </div>

            <div className="py-2.5 border-b border-dashed border-slate-300 text-xs flex justify-between gap-2">
              <span className="text-slate-600">Cliente:</span>
              <span className="font-semibold text-slate-900 text-right">
                {sale.clientName}
                {sale.clientIsFrequent ? ' (Frecuente)' : ''}
              </span>
            </div>

            <div className="py-3 border-b border-dashed border-slate-300 space-y-2">
              <div className="flex justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <span>Artículo</span>
                <span>Importe</span>
              </div>
              {sale.items.map((item) => (
                <div key={item.variantId} className="flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono-num">
                      {item.sku} · Talla {item.size} · {item.quantity} × {formatMXN(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-mono-num font-semibold text-slate-900 shrink-0">
                    {formatMXN(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatMXN(sale.subtotal)}</span>
              </div>
              {sale.discountPercent > 0 && (
                <div className="flex justify-between text-teal-700 font-medium">
                  <span>Descuento ({sale.discountPercent}%)</span>
                  <span className="font-mono-num">-{formatMXN(sale.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
                <span>Total pagado</span>
                <span className="font-mono-num">{formatMXN(sale.total)}</span>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-dashed border-slate-300 text-xs space-y-1 text-slate-600">
              <div className="flex justify-between">
                <span>Método de pago</span>
                <span className="font-semibold text-slate-800 capitalize">{sale.paymentMethod}</span>
              </div>
              {sale.paymentMethod === 'efectivo' && sale.cashReceived !== undefined && (
                <>
                  <div className="flex justify-between">
                    <span>Recibido</span>
                    <span className="font-mono-num">{formatMXN(sale.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Cambio</span>
                    <span className="font-mono-num">{formatMXN(sale.change ?? 0)}</span>
                  </div>
                </>
              )}
              {sale.paymentMethod === 'tarjeta' && sale.cardAuthRef && (
                <div className="flex justify-between">
                  <span>Autorización</span>
                  <span className="font-mono-num font-semibold text-slate-800">
                    {sale.cardAuthRef}
                  </span>
                </div>
              )}
              {sale.pointsEarned > 0 && (
                <div className="flex justify-between text-[#8B5CF6] font-semibold pt-1">
                  <span>Puntos ganados</span>
                  <span className="font-mono-num">+{sale.pointsEarned} pts</span>
                </div>
              )}
            </div>

            <p className="mt-4 text-center text-[11px] text-slate-500">
              ¡Gracias por tu compra en ModaFácil!
            </p>
          </div>
        </div>

        <div className="no-print px-5 pb-5 pt-2 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.99] transition-all whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Imprimir</span>
          </button>
          <button
            type="button"
            onClick={isReprint ? onClose : onNewSale}
            className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-pink-500/20 hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
          >
            {!isReprint && <Plus className="h-4 w-4" />}
            <span>{isReprint ? 'Cerrar' : 'Nueva venta'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
