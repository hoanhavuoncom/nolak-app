export type VndParseFailureReason = 'empty' | 'invalid_chars' | 'nan';

export type VndParseResult =
  | { ok: true; value: number }
  | { ok: false; reason: VndParseFailureReason };

export interface InvalidAmountCheck {
  invalid: boolean;
  reason?: VndParseFailureReason;
}

const NBSP = '\u00A0';

/**
 * Parse Vietnamese / Excel-exported VND currency values safely without producing NaN.
 * Supports:
 * - numbers (rejects NaN / Infinity)
 * - "14.250.000", "14.250.000 ₫", "14.250.000 VNĐ", "14.250.000,5"
 * - "14,5", "-500.000", "(500.000)" accounting negatives
 * - "14,250,000.50" US-formatted CSV exports
 */
export function parseVndInput(raw: unknown): VndParseResult {
  if (raw === null || raw === undefined) {
    return { ok: false, reason: 'empty' };
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return { ok: false, reason: 'nan' };
    }
    return { ok: true, value: Object.is(raw, -0) ? 0 : raw };
  }

  if (typeof raw === 'boolean') {
    return { ok: false, reason: 'invalid_chars' };
  }

  let text = String(raw).replace(/\u00A0/g, ' ').trim();
  if (!text) {
    return { ok: false, reason: 'empty' };
  }

  const lower = text.toLowerCase();
  if (lower === 'nan' || lower === 'infinity' || lower === '-infinity' || lower === '+infinity') {
    return { ok: false, reason: 'nan' };
  }

  // Handle accounting parentheses negative format: "(1.250.000)"
  let isAccountingNegative = false;
  if (text.startsWith('(') && text.endsWith(')')) {
    isAccountingNegative = true;
    text = text.slice(1, -1).trim();
  }

  // Strip allowed Vietnamese currency labels/symbols at start or end
  text = text
    .replace(/^(?:vn[dđ]|[dđ]|₫)\s*/i, '')
    .replace(/\s*(?:vn[dđ]|[dđ]|₫)$/i, '')
    .replace(/\s+/g, '');

  if (!text || text === '-' || text === '+') {
    return { ok: false, reason: 'empty' };
  }

  const afterStripLower = text.toLowerCase();
  if (
    afterStripLower === 'nan' ||
    afterStripLower === 'infinity' ||
    afterStripLower === '-infinity' ||
    afterStripLower === '+infinity'
  ) {
    return { ok: false, reason: 'nan' };
  }

  if (!/^[+-]?[\d.,]+$/.test(text)) {
    return { ok: false, reason: 'invalid_chars' };
  }

  let sign = '';
  if (text.startsWith('-') || text.startsWith('+')) {
    sign = text[0];
    text = text.slice(1);
  }
  if (isAccountingNegative) {
    sign = '-';
  }

  if (!text || !/\d/.test(text)) {
    return { ok: false, reason: 'invalid_chars' };
  }

  const hasDot = text.includes('.');
  const hasComma = text.includes(',');
  let normalized = text;

  if (hasDot && hasComma) {
    const lastDot = text.lastIndexOf('.');
    const lastComma = text.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Vietnamese format: 14.250.000,50
      const intPart = text.slice(0, lastComma).replace(/\./g, '');
      const fracPart = text.slice(lastComma + 1);
      if (!/^\d+$/.test(intPart) || !/^\d+$/.test(fracPart)) {
        return { ok: false, reason: 'invalid_chars' };
      }
      normalized = `${intPart}.${fracPart}`;
    } else {
      // US format: 14,250,000.50
      const intPart = text.slice(0, lastDot).replace(/,/g, '');
      const fracPart = text.slice(lastDot + 1);
      if (!/^\d+$/.test(intPart) || !/^\d+$/.test(fracPart)) {
        return { ok: false, reason: 'invalid_chars' };
      }
      normalized = `${intPart}.${fracPart}`;
    }
  } else if (hasDot) {
    const dotCount = (text.match(/\./g) || []).length;
    if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
      // Vietnamese thousand separators: 14.250.000 or 1.500
      normalized = text.replace(/\./g, '');
    } else if (dotCount === 1) {
      // Standard decimal dot: 14.5 or 1250.25
      if (!/^\d+\.\d+$/.test(text)) {
        return { ok: false, reason: 'invalid_chars' };
      }
      normalized = text;
    } else {
      return { ok: false, reason: 'invalid_chars' };
    }
  } else if (hasComma) {
    const commaCount = (text.match(/,/g) || []).length;
    if (/^[1-9]\d{0,2}(,\d{3})+$/.test(text)) {
      // US thousand separators from bank CSV: 1,500 or 14,250,000
      normalized = text.replace(/,/g, '');
    } else if (commaCount === 1) {
      // Vietnamese decimal comma: 14,5 or 0,125
      if (!/^\d+,\d+$/.test(text)) {
        return { ok: false, reason: 'invalid_chars' };
      }
      normalized = text.replace(',', '.');
    } else {
      return { ok: false, reason: 'invalid_chars' };
    }
  } else if (!/^\d+$/.test(text)) {
    return { ok: false, reason: 'invalid_chars' };
  }

  const parsed = Number(`${sign}${normalized}`);
  if (!Number.isFinite(parsed)) {
    return { ok: false, reason: 'nan' };
  }

  return { ok: true, value: Object.is(parsed, -0) ? 0 : parsed };
}

function numberToPlainDecimalString(abs: number): string {
  const raw = abs.toString();
  if (!/[eE]/.test(raw)) {
    return raw;
  }
  const [mantissa, expStr] = raw.split(/[eE]/);
  const exp = parseInt(expStr, 10);
  const [intPart, fracPart = ''] = mantissa.split('.');
  const digits = intPart + fracPart;
  const decimalPos = intPart.length + exp;

  if (decimalPos <= 0) {
    return `0.${'0'.repeat(-decimalPos)}${digits}`;
  }
  if (decimalPos >= digits.length) {
    return `${digits}${'0'.repeat(decimalPos - digits.length)}`;
  }
  return `${digits.slice(0, decimalPos)}.${digits.slice(decimalPos)}`;
}

/**
 * Format a numeric VND amount with dot thousands separator, comma decimal separator,
 * and a single non-breaking space (\u00A0) before ₫. Never outputs "NaN".
 */
export function formatVnd(amount: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '—';
  }

  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (Number.isInteger(abs)) {
    const intStr =
      abs <= Number.MAX_SAFE_INTEGER
        ? BigInt(abs).toString()
        : numberToPlainDecimalString(abs).split('.')[0];
    const grouped = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${sign}${grouped}${NBSP}₫`;
  }

  // Round safely to 4 decimals max to eliminate floating-point display artifacts
  const roundedStr = abs.toFixed(4).replace(/\.?0+$/, '');
  const [intPart, fracPart] = roundedStr.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (!fracPart) {
    return `${sign}${groupedInt}${NBSP}₫`;
  }
  return `${sign}${groupedInt},${fracPart}${NBSP}₫`;
}

/**
 * Sum VND amounts accurately using BigInt scaled arithmetic to avoid IEEE-754 drift.
 */
export function sumVndAmounts(amounts: number[]): number {
  if (amounts.length === 0) return 0;

  let maxScale = 0;
  const parts: { neg: boolean; intPart: string; fracPart: string }[] = [];

  for (const val of amounts) {
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const neg = val < 0;
    const plain = numberToPlainDecimalString(Math.abs(val));
    const [intPart, fracPart = ''] = plain.split('.');
    const clampedFrac = fracPart.length > 6 ? fracPart.slice(0, 6) : fracPart;
    if (clampedFrac.length > maxScale) {
      maxScale = clampedFrac.length;
    }
    parts.push({ neg, intPart, fracPart: clampedFrac });
  }

  let total = 0n;
  for (const p of parts) {
    const paddedFrac = p.fracPart.padEnd(maxScale, '0');
    const scaled = BigInt(p.intPart + paddedFrac);
    total += p.neg ? -scaled : scaled;
  }

  if (maxScale === 0) {
    return Number(total);
  }

  const isNeg = total < 0n;
  const absTotal = isNeg ? -total : total;
  const digits = absTotal.toString().padStart(maxScale + 1, '0');
  const splitIdx = digits.length - maxScale;
  const intOut = digits.slice(0, splitIdx);
  const fracOut = digits.slice(splitIdx).replace(/0+$/, '');
  const outStr = `${isNeg ? '-' : ''}${intOut}${fracOut ? '.' + fracOut : ''}`;
  const result = Number(outStr);
  return Object.is(result, -0) ? 0 : result;
}

/**
 * Check whether an arbitrary cell value cannot be interpreted as a valid numeric VND amount.
 */
export function isInvalidAmountCell(raw: unknown): InvalidAmountCheck {
  const res = parseVndInput(raw);
  if (res.ok) {
    return { invalid: false };
  }
  return { invalid: true, reason: res.reason };
}
