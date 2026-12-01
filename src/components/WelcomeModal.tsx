import { PackageCheck, ShoppingBag, Sparkles, TrendingUp } from 'lucide-react';

interface WelcomeModalProps {
  open: boolean;
  onClose: () => void;
}

export function WelcomeModal({ open, onClose }: WelcomeModalProps) {
  if (!open) return null;

  const steps = [
    {
      num: '1',
      title: 'Cobra rápido en Vender',
      description: 'Busca prendas por SKU o nombre, elige cliente para aplicar descuentos automáticos y cobra en efectivo o tarjeta.',
      icon: ShoppingBag,
      accent: 'bg-pink-50 text-[#EC4899]',
    },
    {
      num: '2',
      title: 'Controla tu Catálogo e Inventario',
      description: 'Agrega tallas y colores, registra entradas de proveedores y recibe alertas rojas cuando el stock esté bajo.',
      icon: PackageCheck,
      accent: 'bg-purple-50 text-[#8B5CF6]',
    },
    {
      num: '3',
      title: 'Fideliza clientes y revisa Reportes',
      description: 'Acumula puntos a tus clientas frecuentes y consulta tus ventas de hoy y productos estrella.',
      icon: TrendingUp,
      accent: 'bg-teal-50 text-[#14B8A6]',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
    >
      <div className="animate-scale-pop w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-pink-100">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EC4899] via-[#8B5CF6] to-[#FB923C] text-white shadow-md shadow-pink-500/20">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h2 id="welcome-title" className="font-display text-2xl font-extrabold text-slate-900">
              ¡Bienvenida a ModaFácil!
            </h2>
            <p className="text-sm text-slate-600">Tu punto de venta e inventario listo en 3 pasos</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="flex items-start gap-3.5 rounded-2xl bg-[#FFF7FB] p-3.5 border border-pink-100/80"
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${step.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Paso {step.num}: {step.title}
                  </h3>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#8B5CF6] px-6 py-3 text-base font-bold text-white shadow-lg shadow-pink-500/25 hover:opacity-95 active:scale-[0.99] transition-all"
        >
          ¡Empezar a vender!
        </button>
      </div>
    </div>
  );
}
