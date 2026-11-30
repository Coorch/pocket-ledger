const MAX_CENTS = 99_999_999_99;

export function parseAmountToCents(input: string): number | null {
  const compact = input.replace(/\s+/g, '');
  if (!compact || !/^\d+(?:\.\d{1,2})?(?:[+-]\d+(?:\.\d{1,2})?)*$/.test(compact)) return null;
  const parts = compact.match(/[+-]?\d+(?:\.\d{1,2})?/g);
  if (!parts) return null;
  let total = 0;
  for (const part of parts) {
    const sign = part.startsWith('-') ? -1 : 1;
    const raw = part.replace(/^[+-]/, '');
    const [yuan, decimals = ''] = raw.split('.');
    const cents = Number(yuan) * 100 + Number(decimals.padEnd(2, '0'));
    if (!Number.isSafeInteger(cents)) return null;
    total += sign * cents;
  }
  return Number.isSafeInteger(total) && total > 0 && total <= MAX_CENTS ? total : null;
}

export function formatCents(cents: number, opts: { currency?: boolean; showSign?: boolean } = {}): string {
  const { currency = true, showSign = false } = opts;
  const negative = cents < 0;
  const absolute = Math.abs(cents);
  const value = (absolute / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sign = negative ? '-' : showSign && cents > 0 ? '+' : '';
  return `${sign}${currency ? '¥' : ''}${value}`;
}
