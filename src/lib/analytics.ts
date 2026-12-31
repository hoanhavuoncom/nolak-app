import {
  registerNolakTrackHandler,
  type NolakEventName,
  type NolakTrackPayload,
} from './analyticsEvents';

export interface UtmContext {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

export interface AnonymousEventRecord {
  event: NolakEventName;
  params: Record<string, string | number | boolean>;
  timestampIso: string;
}

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (command: 'event', eventName: string, params?: Record<string, unknown>) => void;
    plausible?: (eventName: string, options?: { props?: Record<string, unknown> }) => void;
    __NOLAK_ANALYTICS_LOG__?: AnonymousEventRecord[];
  }
}

const UTM_STORAGE_KEY = 'nolak_session_utm_v1';
const MAX_LOG_SIZE = 50;

const ALLOWED_EVENTS = new Set<NolakEventName>([
  'page_view',
  'tool_selected',
  'file_processed_count',
  'match_completed_ms',
  'pdf_exported',
  'share_zalo_clicked',
]);

// Strict allowlist per approved anonymous event schema.
// Zero filenames, zero spreadsheet contents, zero tax IDs, zero VNĐ values.
const EVENT_ALLOWED_KEYS: Record<NolakEventName, ReadonlySet<string>> = {
  page_view: new Set([
    'page_path',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ]),
  tool_selected: new Set(['tool_id']),
  file_processed_count: new Set(['tool_id', 'file_count', 'row_bucket']),
  match_completed_ms: new Set(['duration_ms', 'row_bucket', 'exact_ratio_bucket']),
  pdf_exported: new Set(['page_count', 'receipt_count', 'grid_mode']),
  share_zalo_clicked: new Set(['share_surface']),
};

// Patterns indicating accidental PII, file names, tax IDs, or financial figures
const FILE_EXT_RE = /\.(xlsx|xls|csv|pdf|png|jpe?g|webp|heic|heif|xml|doc|docx)(\b|$)/i;
const CURRENCY_OR_MONEY_RE = /(₫|\bvnd\b|\bvnđ\b|\d{1,3}(\.\d{3}){2,})/i;
const TAX_OR_EMAIL_RE = /(@|\b\d{10}(-\d{3})?\b)/;

const UTM_KEYS: Array<keyof UtmContext> = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
];

let memoryUtm: UtmContext = {};
const eventRingBuffer: AnonymousEventRecord[] = [];
let initialized = false;

export function toRowBucket(rowCount: number): string {
  if (!Number.isFinite(rowCount) || rowCount <= 0) return '0';
  if (rowCount <= 50) return '1-50';
  if (rowCount <= 250) return '51-250';
  if (rowCount <= 1000) return '251-1000';
  if (rowCount <= 3000) return '1001-3000';
  if (rowCount <= 5000) return '3001-5000';
  return '5000+';
}

export function toExactRatioBucket(matchedExact: number, totalRows: number): string {
  if (!Number.isFinite(totalRows) || totalRows <= 0) return '0%';
  const ratio = Math.max(0, Math.min(1, matchedExact / totalRows));
  if (ratio >= 0.9) return '90-100%';
  if (ratio >= 0.7) return '70-89%';
  if (ratio >= 0.5) return '50-69%';
  if (ratio >= 0.25) return '25-49%';
  return '0-24%';
}

function isSensitiveString(value: string): boolean {
  if (value.length > 80) return true;
  if (FILE_EXT_RE.test(value)) return true;
  if (CURRENCY_OR_MONEY_RE.test(value)) return true;
  if (TAX_OR_EMAIL_RE.test(value)) return true;
  return false;
}

function normalizeSafeString(value: string): string | null {
  const cleaned = value.trim().slice(0, 80);
  if (!cleaned) return null;
  if (isSensitiveString(cleaned)) return null;
  // Allow only clean route/slug/UTM/bucket characters (no free-form spreadsheet sentences)
  if (!/^[a-zA-Z0-9_\-/:.#%+=&]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

/**
 * Privacy-first firewall: strips any non-allowlisted key and rejects any string
 * resembling filenames, cell content, emails, tax codes, or currency amounts.
 */
export function sanitizeTrackingPayload(
  eventName: NolakEventName,
  rawPayload?: NolakTrackPayload,
): Record<string, string | number | boolean> {
  if (!ALLOWED_EVENTS.has(eventName) || !rawPayload) return {};
  const allowedKeys = EVENT_ALLOWED_KEYS[eventName];
  const safe: Record<string, string | number | boolean> = {};

  for (const [rawKey, rawVal] of Object.entries(rawPayload)) {
    if (rawVal === undefined || rawVal === null) continue;

    // Map legacy emitter key names cleanly into the strict approved schema
    let targetKey = rawKey;
    let value: string | number | boolean = rawVal;

    if (eventName === 'page_view' && rawKey === 'route' && typeof rawVal === 'string') {
      targetKey = 'page_path';
      value = rawVal === 'hub' ? '/' : `/${rawVal}`;
    } else if (eventName === 'tool_selected' && rawKey === 'tool' && typeof rawVal === 'string') {
      targetKey = 'tool_id';
    } else if (
      eventName === 'file_processed_count' &&
      rawKey === 'tool' &&
      typeof rawVal === 'string'
    ) {
      targetKey = 'tool_id';
    } else if (
      eventName === 'file_processed_count' &&
      rawKey === 'count' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'file_count';
    } else if (
      eventName === 'file_processed_count' &&
      rawKey === 'rowCount' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'row_bucket';
      value = toRowBucket(rawVal);
    } else if (
      eventName === 'match_completed_ms' &&
      rawKey === 'durationMs' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'duration_ms';
    } else if (
      eventName === 'match_completed_ms' &&
      rawKey === 'totalRows' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'row_bucket';
      value = toRowBucket(rawVal);
    } else if (
      eventName === 'match_completed_ms' &&
      rawKey === 'exactRatio' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'exact_ratio_bucket';
      const clamped = Math.max(0, Math.min(1, rawVal));
      value = toExactRatioBucket(clamped, 1);
    } else if (
      eventName === 'pdf_exported' &&
      rawKey === 'pageCount' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'page_count';
    } else if (
      eventName === 'pdf_exported' &&
      rawKey === 'receiptCount' &&
      typeof rawVal === 'number'
    ) {
      targetKey = 'receipt_count';
    } else if (
      eventName === 'pdf_exported' &&
      rawKey === 'gridMode' &&
      typeof rawVal === 'string'
    ) {
      targetKey = 'grid_mode';
    } else if (
      eventName === 'share_zalo_clicked' &&
      rawKey === 'surface' &&
      typeof rawVal === 'string'
    ) {
      targetKey = 'share_surface';
    }

    if (!allowedKeys.has(targetKey)) continue;

    if (typeof value === 'boolean') {
      safe[targetKey] = value;
    } else if (typeof value === 'number') {
      if (Number.isFinite(value) && value >= 0) {
        // Round metrics to safe non-negative integers so financial cents cannot leak
        safe[targetKey] = Math.round(value);
      }
    } else if (typeof value === 'string') {
      // Never accept currency/filename/email/tax even in mapped keys
      const normalized = normalizeSafeString(value);
      if (normalized !== null) {
        safe[targetKey] = normalized;
      }
    }
  }

  return safe;
}

export function extractUtmFromSearch(search: string): UtmContext {
  const params = new URLSearchParams(search || '');
  const utm: UtmContext = {};
  for (const key of UTM_KEYS) {
    const raw = params.get(key);
    if (!raw) continue;
    const safe = normalizeSafeString(raw);
    if (safe) {
      utm[key] = safe;
    }
  }
  return utm;
}

export function getStoredUtm(): UtmContext {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const raw = window.sessionStorage.getItem(UTM_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UtmContext;
        const clean: UtmContext = {};
        for (const key of UTM_KEYS) {
          if (typeof parsed[key] === 'string') {
            const safe = normalizeSafeString(parsed[key]!);
            if (safe) clean[key] = safe;
          }
        }
        return clean;
      }
    } catch {
      // Ignore storage access errors in private browsing contexts.
    }
  }
  return { ...memoryUtm };
}

function captureSessionUtm(): UtmContext {
  if (typeof window === 'undefined') return memoryUtm;
  const fromUrl = extractUtmFromSearch(window.location.search);
  const hashQueryIdx = window.location.hash.indexOf('?');
  const fromHash =
    hashQueryIdx >= 0
      ? extractUtmFromSearch(window.location.hash.slice(hashQueryIdx + 1))
      : {};
  const merged: UtmContext = {
    ...getStoredUtm(),
    ...fromUrl,
    ...fromHash,
  };
  memoryUtm = merged;
  if (window.sessionStorage && Object.keys(merged).length > 0) {
    try {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Keep in-memory fallback only.
    }
  }
  return merged;
}

export function trackAnonymousEvent(
  eventName: NolakEventName,
  rawPayload?: NolakTrackPayload,
): AnonymousEventRecord | null {
  if (!ALLOWED_EVENTS.has(eventName)) return null;

  const basePayload: NolakTrackPayload = { ...(rawPayload || {}) };
  if (eventName === 'page_view') {
    const utm = getStoredUtm();
    for (const key of UTM_KEYS) {
      if (utm[key] && !basePayload[key]) {
        basePayload[key] = utm[key];
      }
    }
    if (!basePayload.page_path && !basePayload.route && typeof window !== 'undefined') {
      basePayload.page_path = window.location.hash
        ? window.location.hash.replace(/^#/, '').split('?')[0] || '/'
        : window.location.pathname || '/';
    }
  }

  const sanitized = sanitizeTrackingPayload(eventName, basePayload);
  const record: AnonymousEventRecord = {
    event: eventName,
    params: sanitized,
    timestampIso: new Date().toISOString(),
  };

  eventRingBuffer.push(record);
  if (eventRingBuffer.length > MAX_LOG_SIZE) {
    eventRingBuffer.shift();
  }

  if (typeof window !== 'undefined') {
    window.__NOLAK_ANALYTICS_LOG__ = [...eventRingBuffer];

    // Bridge safely ONLY when the site owner explicitly injects GA4 / GTM / Plausible.
    // Zero outbound network requests are made by NOLAK itself.
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...sanitized });
    }
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, sanitized);
    }
    if (typeof window.plausible === 'function') {
      window.plausible(eventName, { props: sanitized });
    }
  }

  return record;
}

export function getAnonymousEventLog(): AnonymousEventRecord[] {
  return [...eventRingBuffer];
}

export function resetAnalyticsForTests(): void {
  eventRingBuffer.length = 0;
  memoryUtm = {};
  initialized = false;
  if (typeof window !== 'undefined') {
    window.__NOLAK_ANALYTICS_LOG__ = [];
    try {
      window.sessionStorage?.removeItem(UTM_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function initNolakAnalytics(): void {
  if (initialized) return;
  initialized = true;
  captureSessionUtm();
  registerNolakTrackHandler((eventName, payload) => {
    trackAnonymousEvent(eventName, payload);
  });
}
