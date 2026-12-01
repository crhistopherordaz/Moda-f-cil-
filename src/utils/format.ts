export function formatMXN(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatTimeOnly(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLast7Days(): { key: string; label: string; fullLabel: string }[] {
  const days: { key: string; label: string; fullLabel: string }[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = getLocalDayKey(d);
    const label = new Intl.DateTimeFormat('es-MX', { weekday: 'short' })
      .format(d)
      .replace('.', '')
      .slice(0, 3);
    const fullLabel = new Intl.DateTimeFormat('es-MX', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    }).format(d);
    days.push({
      key,
      label: label.charAt(0).toUpperCase() + label.slice(1),
      fullLabel,
    });
  }
  return days;
}

export function calculateDiscount(
  subtotal: number,
  isFrequentClient: boolean
): {
  discountPercent: number;
  discountAmount: number;
  total: number;
} {
  if (subtotal <= 0) {
    return { discountPercent: 0, discountAmount: 0, total: 0 };
  }

  let discountPercent = 0;
  if (isFrequentClient) {
    if (subtotal >= 1500) {
      discountPercent = 15;
    } else if (subtotal >= 800) {
      discountPercent = 10;
    } else {
      discountPercent = 5;
    }
  } else {
    if (subtotal >= 2000) {
      discountPercent = 5;
    } else {
      discountPercent = 0;
    }
  }

  const discountAmount = Math.round(subtotal * (discountPercent / 100) * 100) / 100;
  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);

  return {
    discountPercent,
    discountAmount,
    total,
  };
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}
