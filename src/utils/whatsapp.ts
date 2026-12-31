/**
 * Normalizes Indonesian phone numbers for WhatsApp (wa.me/62...)
 */
export function normalizeWhatsAppNumber(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone?: string | null, message?: string): string | null {
  const num = normalizeWhatsAppNumber(phone);
  if (!num || num.length < 9) return null;
  const base = `https://wa.me/${num}`;
  if (message && message.trim()) {
    return `${base}?text=${encodeURIComponent(message.trim())}`;
  }
  return base;
}

export function formatIndonesianDate(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getHariIniIndonesia(): 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu' {
  const day = new Date().getDay();
  const map: Record<number, 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu'> = {
    0: 'Senin',
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
    6: 'Sabtu',
  };
  return map[day] || 'Senin';
}

export function daysDifferenceFromToday(targetIso?: string): number | null {
  if (!targetIso) return null;
  const todayStr = getTodayISO();
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [yy, mm, dd] = targetIso.split('-').map(Number);
  if (!yy || !mm || !dd) return null;
  const todayMs = new Date(ty, tm - 1, td).getTime();
  const targetMs = new Date(yy, mm - 1, dd).getTime();
  return Math.round((targetMs - todayMs) / (1000 * 60 * 60 * 24));
}

export function getInitials(name?: string): string {
  if (!name) return '?';
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function safeImageSrc(src?: string): string | null {
  if (!src) return null;
  if (src.startsWith('/src/assets/images/')) return src;
  if (src.startsWith('data:image/jpeg;base64,')) return src;
  if (src.startsWith('data:image/png;base64,')) return src;
  if (src.startsWith('data:image/webp;base64,')) return src;
  if (src.startsWith('https://') || src.startsWith('http://')) return src;
  return null;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean | undefined)[][]) {
  const escapeCell = (val: string | number | boolean | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
