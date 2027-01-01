const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export function getTodayDateString(timeZone = DEFAULT_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2027, (m ?? 1) - 1, (d ?? 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatReadableDate(dateStr: string, includeWeekday = false): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2027, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    ...(includeWeekday ? { weekday: 'short' } : {}),
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatDateStepperLabel(dateStr: string): string {
  const today = getTodayDateString();
  const base = formatReadableDate(dateStr, false);
  return dateStr === today ? `${base} · Today` : base;
}

export function formatMinorToRupees(minorInput: string | number | bigint, showSign = false): string {
  const raw = typeof minorInput === 'bigint' ? minorInput : BigInt(String(minorInput || '0'));
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const rupees = abs / 100n;
  const paise = abs % 100n;
  const rupeeFormatted = rupees.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const paiseStr = String(paise).padStart(2, '0');
  const sign = neg ? '-' : showSign && raw > 0n ? '+' : '';
  return `${sign}₹${rupeeFormatted}.${paiseStr}`;
}

export function parseRupeesToMinor(input: string): string | null {
  const clean = input.replace(/[₹,\s]/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const [wholeStr, fracStr = ''] = clean.split('.');
  const whole = BigInt(wholeStr || '0');
  const frac = BigInt(fracStr.padEnd(2, '0'));
  const minor = whole * 100n + frac;
  if (minor <= 0n) return null;
  return minor.toString();
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimeIst(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: DEFAULT_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function daysUntilDate(dateStr: string): number {
  const today = getTodayDateString();
  const [ty, tm, td] = today.split('-').map(Number);
  const [y, m, d] = dateStr.split('-').map(Number);
  const tUtc = Date.UTC(ty ?? 2027, (tm ?? 1) - 1, td ?? 1);
  const dUtc = Date.UTC(y ?? 2027, (m ?? 1) - 1, d ?? 1);
  return Math.round((dUtc - tUtc) / 86_400_000);
}
