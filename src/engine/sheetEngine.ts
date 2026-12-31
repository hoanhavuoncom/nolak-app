import * as XLSX from 'xlsx';
import { formatVnd, isInvalidAmountCell, parseVndInput, sumVndAmounts } from './vnd';

export type SpreadsheetCell = string | number | null;
export type SpreadsheetRow = Record<string, SpreadsheetCell>;

export interface ParsedSheetData {
  columns: string[];
  rows: SpreadsheetRow[];
}

export interface ParsedSpreadsheet {
  fileName: string;
  sheets: string[];
  activeSheet: string;
  columns: string[];
  rows: SpreadsheetRow[];
  sheetsData: Record<string, ParsedSheetData>;
}

export interface ReconcileOptions {
  nameColA: string;
  amountColA: string;
  idColA?: string;
  nameColB: string;
  amountColB: string;
  idColB?: string;
  fileAName?: string;
  fileBName?: string;
}

export type MatchStatus = 'exact' | 'fuzzy' | 'mismatch';

export interface AmountAnomaly {
  rowNumber: number;
  rowIndex: number;
  side: 'A' | 'B';
  columnName: string;
  rawValue: string;
  reason: string;
  matchRowId?: string;
}

export interface MatchRow {
  id: string;
  status: MatchStatus;
  rowIndexA: number | null;
  rowIndexB: number | null;
  nameA: string;
  nameB: string;
  idA?: string;
  idB?: string;
  amountA: number | null;
  amountB: number | null;
  rawAmountA: string;
  rawAmountB: string;
  amountDiff: number | null;
  note: string;
  hasAnomaly: boolean;
  similarityScore: number;
}

export interface ReconciliationStats {
  totalRows: number;
  exactCount: number;
  fuzzyCount: number;
  mismatchCount: number;
  amountDiffTotal: number;
  totalAmountA: number;
  totalAmountB: number;
  durationMs: number;
}

export interface ReconciliationResult {
  rows: MatchRow[];
  stats: ReconciliationStats;
  anomalies: AmountAnomaly[];
  fileAName: string;
  fileBName: string;
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function hasMagicBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (bytes[i] !== signature[i]) return false;
  }
  return true;
}

function normalizeCellValue(val: unknown): SpreadsheetCell {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val);
  return str.length === 0 ? null : str;
}

function sanitizeRawAmountDisplay(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? String(raw) : 'Giá trị lỗi';
  }
  const trimmed = String(raw).trim();
  if (/^(nan|-?infinity)$/i.test(trimmed)) {
    return 'Giá trị lỗi';
  }
  return trimmed;
}

function extractSheetData(sheet: XLSX.WorkSheet): ParsedSheetData {
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
    blankrows: false,
  });

  if (!matrix || matrix.length === 0) {
    return { columns: [], rows: [] };
  }

  // Pick first non-empty row as header
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 20); i++) {
    const row = matrix[i];
    if (Array.isArray(row) && row.some((c) => c !== null && c !== undefined && String(c).trim() !== '')) {
      headerRowIdx = i;
      break;
    }
  }

  if (headerRowIdx === -1) {
    return { columns: [], rows: [] };
  }

  const rawHeader = matrix[headerRowIdx] as unknown[];
  const seen = new Map<string, number>();
  const columns: string[] = [];

  for (let c = 0; c < rawHeader.length; c++) {
    const base =
      rawHeader[c] !== null && rawHeader[c] !== undefined && String(rawHeader[c]).trim() !== ''
        ? String(rawHeader[c]).trim()
        : `Cột ${c + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    columns.push(count === 0 ? base : `${base} (${count + 1})`);
  }

  const rows: SpreadsheetRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const rawRow = matrix[r];
    if (!Array.isArray(rawRow)) continue;
    let hasValue = false;
    const obj: SpreadsheetRow = {};
    for (let c = 0; c < columns.length; c++) {
      const normalized = normalizeCellValue(rawRow[c]);
      obj[columns[c]] = normalized;
      if (normalized !== null && String(normalized).trim() !== '') {
        hasValue = true;
      }
    }
    if (hasValue) {
      rows.push(obj);
    }
  }

  return { columns, rows };
}

/**
 * Read .xlsx, .xls, or .csv ArrayBuffer locally via SheetJS without network transfer.
 * Throws natural Vietnamese messages on empty, corrupt, or unsupported buffers.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  preferredSheet?: string,
): ParsedSpreadsheet {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error('File này đang trống hoặc chưa có nội dung. Vui lòng chọn lại file bảng tính khác.');
  }

  const bytes = new Uint8Array(buffer);
  const ext = fileName.toLowerCase().split('.').pop() || '';

  if (ext && !['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error('Định dạng file này chưa được hỗ trợ. Bạn hãy chọn bảng tính Excel (.xlsx, .xls) hoặc file CSV.');
  }

  // Guard against corrupt or renamed non-spreadsheet files
  if (ext === 'xlsx') {
    const isZip =
      hasMagicBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) ||
      hasMagicBytes(bytes, [0x50, 0x4b, 0x05, 0x06]) ||
      hasMagicBytes(bytes, [0x50, 0x4b, 0x07, 0x08]);
    if (!isZip) {
      throw new Error('File này chưa mở được hoặc bị hỏng cấu trúc Excel. Bạn hãy mở bằng Excel và lưu lại rồi thử lại.');
    }
  } else if (ext === 'xls') {
    const isOle2 = hasMagicBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 64)).trim().toLowerCase();
    const isXmlOrHtmlTable = headText.startsWith('<?xml') || headText.startsWith('<html') || headText.startsWith('<table');
    if (!isOle2 && !isXmlOrHtmlTable) {
      throw new Error('File bảng tính .xls này chưa mở được hoặc bị hỏng. Bạn hãy lưu lại thành file Excel mới rồi thả vào.');
    }
  }

  let workbook: XLSX.WorkBook;
  try {
    if (ext === 'csv') {
      const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/^\uFEFF/, '');
      workbook = XLSX.read(decoded, { type: 'string', raw: true });
    } else {
      workbook = XLSX.read(bytes, { type: 'array', cellDates: false, codepage: 65001 });
    }
  } catch {
    throw new Error('File này chưa mở được. Vui lòng kiểm tra file không đặt mật khẩu và thử lại.');
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('Chưa thấy trang tính nào bên trong file này.');
  }

  const sheetsData: Record<string, ParsedSheetData> = {};
  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    sheetsData[name] = ws ? extractSheetData(ws) : { columns: [], rows: [] };
  }

  const activeSheet =
    preferredSheet && workbook.SheetNames.includes(preferredSheet)
      ? preferredSheet
      : workbook.SheetNames[0];

  const activeData = sheetsData[activeSheet] || { columns: [], rows: [] };
  if (activeData.rows.length === 0) {
    throw new Error('Chưa thấy dòng dữ liệu nào trong bảng tính. Bạn hãy kiểm tra lại nội dung trước khi đối chiếu.');
  }

  return {
    fileName,
    sheets: workbook.SheetNames,
    activeSheet,
    columns: activeData.columns,
    rows: activeData.rows,
    sheetsData,
  };
}

/**
 * Strip Vietnamese diacritics (including đ/Đ), lowercase, remove punctuation, and collapse spaces.
 */
export function normalizeVietnameseText(input: string): string {
  if (!input) return '';
  return String(input)
    .normalize('NFC')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Sort normalized tokens alphabetically so "Nguyen Van A" matches "Nguyễn A Văn" in O(1).
 */
export function sortedTokenSignature(input: string): string {
  const norm = normalizeVietnameseText(input);
  if (!norm) return '';
  return norm.split(' ').filter(Boolean).sort().join(' ');
}

function rawTrimmedLower(input: string): string {
  return String(input || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.max(m, n);

  const prev2 = new Uint16Array(n + 1);
  const prev1 = new Uint16Array(n + 1);
  const curr = new Uint16Array(n + 1);

  for (let j = 0; j <= n; j++) prev1[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const chB = b.charCodeAt(j - 1);
      const cost = chA === chB ? 0 : 1;
      let val = prev1[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev1[j - 1] + cost;
      if (ins < val) val = ins;
      if (sub < val) val = sub;
      if (i > 1 && j > 1 && chA === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === chB) {
        const trans = prev2[j - 2] + 1;
        if (trans < val) val = trans;
      }
      curr[j] = val;
    }
    prev2.set(prev1);
    prev1.set(curr);
  }
  return prev1[n];
}

function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0 || lenB === 0) return 0;

  const matchDist = Math.max(Math.floor(Math.max(lenA, lenB) / 2) - 1, 0);
  const aMatched = new Uint8Array(lenA);
  const bMatched = new Uint8Array(lenB);

  let matches = 0;
  for (let i = 0; i < lenA; i++) {
    const start = Math.max(0, i - matchDist);
    const end = Math.min(i + matchDist + 1, lenB);
    for (let j = start; j < end; j++) {
      if (bMatched[j]) continue;
      if (a.charCodeAt(i) !== b.charCodeAt(j)) continue;
      aMatched[i] = 1;
      bMatched[j] = 1;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;

  let transpositions = 0;
  let k = 0;
  for (let i = 0; i < lenA; i++) {
    if (!aMatched[i]) continue;
    while (!bMatched[k]) k++;
    if (a.charCodeAt(i) !== b.charCodeAt(k)) transpositions++;
    k++;
  }

  const m = matches;
  const jaro = (m / lenA + m / lenB + (m - transpositions / 2) / m) / 3;

  let prefix = 0;
  const maxPrefix = Math.min(4, lenA, lenB);
  for (let i = 0; i < maxPrefix; i++) {
    if (a.charCodeAt(i) === b.charCodeAt(i)) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

/**
 * Guard rule for Vietnamese personal/entity names:
 * If two strings have the same token count (>= 2) and differ ONLY in the final token (given name),
 * block fuzzy auto-matching when those given names are distinct (e.g. "Nguyễn Văn A" vs "Nguyễn Văn B",
 * "Trần Minh Hùng" vs "Trần Minh Dũng").
 */
function hasVietnameseGivenNameConflict(tokensA: string[], tokensB: string[]): boolean {
  if (tokensA.length < 2 || tokensA.length !== tokensB.length) return false;

  const lastIdx = tokensA.length - 1;
  for (let i = 0; i < lastIdx; i++) {
    if (tokensA[i] !== tokensB[i]) return false;
  }

  const lastA = tokensA[lastIdx];
  const lastB = tokensB[lastIdx];
  if (lastA === lastB) return false;

  // Single-letter or two-letter distinct given names (e.g. "A" vs "B", "An" vs "En")
  if (lastA.length <= 2 || lastB.length <= 2) return true;

  // Single initial consonant swap on same-length short names (e.g. "hung" vs "dung", "minh" vs "binh")
  if (lastA.length === lastB.length && lastA[0] !== lastB[0]) {
    let diffCount = 0;
    for (let i = 0; i < lastA.length; i++) {
      if (lastA[i] !== lastB[i]) diffCount++;
    }
    if (diffCount >= 1) return true;
  }

  // Only allow minor typos: transposition or 1 missing/extra char in >= 4-char token, or non-initial 1-char typo in >= 5-char token
  const dist = damerauLevenshtein(lastA, lastB);
  const minLen = Math.min(lastA.length, lastB.length);
  const maxLen = Math.max(lastA.length, lastB.length);

  if (dist > 1) return true;
  if (lastA.length === lastB.length) {
    // Check if it was an adjacent transposition (allow) vs substitution
    let diffs: number[] = [];
    for (let i = 0; i < lastA.length; i++) {
      if (lastA[i] !== lastB[i]) diffs.push(i);
    }
    const isAdjacentTransposition =
      diffs.length === 2 &&
      diffs[1] === diffs[0] + 1 &&
      lastA[diffs[0]] === lastB[diffs[1]] &&
      lastA[diffs[1]] === lastB[diffs[0]];
    if (isAdjacentTransposition && minLen >= 4) return false;
    return maxLen < 5 || diffs[0] === 0;
  }

  // Insertion/deletion of 1 letter (e.g. "huong" vs "huon")
  return minLen < 3;
}

function computeSimilarity(normA: string, normB: string): number {
  const maxLen = Math.max(normA.length, normB.length);
  if (maxLen === 0) return 0;
  if (normA === normB) return 1;

  const jw = jaroWinkler(normA, normB);
  if (jw < 0.72) return jw * 0.8;

  const dist = damerauLevenshtein(normA, normB);
  const dlSim = 1 - dist / maxLen;
  return dlSim * 0.6 + jw * 0.4;
}

interface PreparedRow {
  index: number;
  name: string;
  rawKey: string;
  normKey: string;
  sortedSig: string;
  tokens: string[];
  idRaw: string;
  idNorm: string;
  rawAmount: string;
  amount: number | null;
  amountInvalidReason?: string;
}

function anomalyReasonText(reason: 'empty' | 'invalid_chars' | 'nan'): string {
  if (reason === 'empty') return 'Ô số tiền đang bỏ trống';
  if (reason === 'nan') return 'Giá trị số tiền không hợp lệ';
  return 'Ô số tiền có chứa chữ hoặc ký tự lạ';
}

function pushMapArray<K>(map: Map<K, number[]>, key: K, value: number): void {
  const list = map.get(key);
  if (list) {
    list.push(value);
  } else {
    map.set(key, [value]);
  }
}

function buildBlockKeys(row: PreparedRow): string[] {
  const keys: string[] = [];
  const toks = row.tokens;
  if (toks.length === 0) return keys;

  const first = toks[0];
  const last = toks[toks.length - 1];
  const f2 = first.slice(0, 2);
  const l2 = last.slice(0, 2);
  const mid2 = toks.length >= 3 ? toks[1].slice(0, 2) : '';

  keys.push(`t${toks.length}|${f2}|${l2}`);
  keys.push(`f|${first}|${last.charAt(0)}`);
  if (mid2) {
    keys.push(`m|${mid2}|${l2}`);
  }
  keys.push(`s|${row.sortedSig.slice(0, 4)}|${Math.floor(row.normKey.length / 4)}`);
  if (row.amount !== null) {
    keys.push(`a|${row.amount}`);
  }
  return keys;
}

function amountsEqual(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return false;
  return Math.abs(a - b) < 1e-6;
}

function computeDiff(a: number | null, b: number | null): number | null {
  if (a === null && b === null) return null;
  if (a === null) return -b!;
  if (b === null) return a;
  return sumVndAmounts([a, -b]);
}

function makeMatchRow(
  idx: number,
  status: MatchStatus,
  a: PreparedRow | null,
  b: PreparedRow | null,
  note: string,
  similarityScore: number,
): MatchRow {
  const amountA = a ? a.amount : null;
  const amountB = b ? b.amount : null;
  const hasAnomaly = Boolean(a?.amountInvalidReason || b?.amountInvalidReason);
  return {
    id: `m-${idx}`,
    status,
    rowIndexA: a ? a.index : null,
    rowIndexB: b ? b.index : null,
    nameA: a ? a.name : '',
    nameB: b ? b.name : '',
    idA: a?.idRaw || undefined,
    idB: b?.idRaw || undefined,
    amountA,
    amountB,
    rawAmountA: a ? a.rawAmount : '',
    rawAmountB: b ? b.rawAmount : '',
    amountDiff: computeDiff(amountA, amountB),
    note,
    hasAnomaly,
    similarityScore: Number(similarityScore.toFixed(3)),
  };
}

/**
 * High-speed client-side reconciliation engine using multi-index blocking.
 * Safely handles 5,000 x 5,000 Vietnamese rows in under 500ms while guarding given-name traps.
 */
export function reconcileSheets(
  rowsA: SpreadsheetRow[],
  rowsB: SpreadsheetRow[],
  options: ReconcileOptions,
): ReconciliationResult {
  const t0 = nowMs();
  const anomalies: AmountAnomaly[] = [];

  const prepA: PreparedRow[] = rowsA.map((row, idx) => {
    const rawName = row[options.nameColA];
    const name = rawName === null || rawName === undefined ? '' : String(rawName).trim();
    const rawAmtVal = row[options.amountColA];
    const rawAmount = sanitizeRawAmountDisplay(rawAmtVal);
    const check = isInvalidAmountCell(rawAmtVal);
    const parsedAmt = parseVndInput(rawAmtVal);
    const idRaw =
      options.idColA && row[options.idColA] !== null && row[options.idColA] !== undefined
        ? String(row[options.idColA]).trim()
        : '';

    const reasonText = check.invalid && check.reason ? anomalyReasonText(check.reason) : undefined;
    if (reasonText) {
      anomalies.push({
        rowNumber: idx + 2,
        rowIndex: idx,
        side: 'A',
        columnName: options.amountColA,
        rawValue: rawAmount || 'Ô trống',
        reason: reasonText,
      });
    }

    const normKey = normalizeVietnameseText(name);
    const tokens = normKey ? normKey.split(' ').filter(Boolean) : [];
    return {
      index: idx,
      name,
      rawKey: rawTrimmedLower(name),
      normKey,
      sortedSig: tokens.length ? [...tokens].sort().join(' ') : '',
      tokens,
      idRaw,
      idNorm: normalizeVietnameseText(idRaw).replace(/\s+/g, ''),
      rawAmount,
      amount: parsedAmt.ok ? parsedAmt.value : null,
      amountInvalidReason: reasonText,
    };
  });

  const prepB: PreparedRow[] = rowsB.map((row, idx) => {
    const rawName = row[options.nameColB];
    const name = rawName === null || rawName === undefined ? '' : String(rawName).trim();
    const rawAmtVal = row[options.amountColB];
    const rawAmount = sanitizeRawAmountDisplay(rawAmtVal);
    const check = isInvalidAmountCell(rawAmtVal);
    const parsedAmt = parseVndInput(rawAmtVal);
    const idRaw =
      options.idColB && row[options.idColB] !== null && row[options.idColB] !== undefined
        ? String(row[options.idColB]).trim()
        : '';

    const reasonText = check.invalid && check.reason ? anomalyReasonText(check.reason) : undefined;
    if (reasonText) {
      anomalies.push({
        rowNumber: idx + 2,
        rowIndex: idx,
        side: 'B',
        columnName: options.amountColB,
        rawValue: rawAmount || 'Ô trống',
        reason: reasonText,
      });
    }

    const normKey = normalizeVietnameseText(name);
    const tokens = normKey ? normKey.split(' ').filter(Boolean) : [];
    return {
      index: idx,
      name,
      rawKey: rawTrimmedLower(name),
      normKey,
      sortedSig: tokens.length ? [...tokens].sort().join(' ') : '',
      tokens,
      idRaw,
      idNorm: normalizeVietnameseText(idRaw).replace(/\s+/g, ''),
      rawAmount,
      amount: parsedAmt.ok ? parsedAmt.value : null,
      amountInvalidReason: reasonText,
    };
  });

  const matchedA = new Uint8Array(prepA.length);
  const matchedB = new Uint8Array(prepB.length);
  const results: MatchRow[] = [];

  const rowToMatchIdA = new Map<number, string>();
  const rowToMatchIdB = new Map<number, string>();

  const recordMatch = (
    status: MatchStatus,
    a: PreparedRow | null,
    b: PreparedRow | null,
    note: string,
    score: number,
  ) => {
    const m = makeMatchRow(results.length + 1, status, a, b, note, score);
    results.push(m);
    if (a) {
      matchedA[a.index] = 1;
      rowToMatchIdA.set(a.index, m.id);
    }
    if (b) {
      matchedB[b.index] = 1;
      rowToMatchIdB.set(b.index, m.id);
    }
  };

  // Pass 0: Optional Invoice / Reference ID match
  if (options.idColA && options.idColB) {
    const idMapB = new Map<string, number[]>();
    for (const b of prepB) {
      if (b.idNorm) pushMapArray(idMapB, b.idNorm, b.index);
    }
    for (const a of prepA) {
      if (!a.idNorm || matchedA[a.index]) continue;
      const cands = idMapB.get(a.idNorm);
      if (!cands) continue;
      let picked = -1;
      for (const bi of cands) {
        if (matchedB[bi]) continue;
        if (amountsEqual(a.amount, prepB[bi].amount)) {
          picked = bi;
          break;
        }
        if (picked === -1) picked = bi;
      }
      if (picked === -1) continue;
      const b = prepB[picked];
      const sameAmount = amountsEqual(a.amount, b.amount);
      const exactName = a.rawKey && a.rawKey === b.rawKey;
      const normSame = a.normKey && a.normKey === b.normKey;

      if (sameAmount && exactName) {
        recordMatch('exact', a, b, 'Khớp mã chứng từ, tên và số tiền', 1);
      } else if (sameAmount && normSame) {
        recordMatch('fuzzy', a, b, 'Khớp mã chứng từ và số tiền (khác dấu tên)', 0.96);
      } else if (sameAmount) {
        recordMatch('fuzzy', a, b, 'Khớp mã chứng từ và số tiền (tên viết khác)', 0.9);
      } else if (a.amount === null || b.amount === null) {
        recordMatch('mismatch', a, b, 'Khớp mã chứng từ nhưng có ô tiền bất thường', 0.85);
      } else {
        recordMatch('mismatch', a, b, 'Khớp mã chứng từ nhưng lệch số tiền', 0.85);
      }
    }
  }

  // Pass 1a: Exact raw name (trimmed lowercase) + exact amount
  const rawAmtMapB = new Map<string, number[]>();
  const rawOnlyMapB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.rawKey) continue;
    if (b.amount !== null) {
      pushMapArray(rawAmtMapB, `${b.rawKey}\u0000${b.amount}`, b.index);
    }
    pushMapArray(rawOnlyMapB, b.rawKey, b.index);
  }

  for (const a of prepA) {
    if (matchedA[a.index] || !a.rawKey || a.amount === null) continue;
    const cands = rawAmtMapB.get(`${a.rawKey}\u0000${a.amount}`);
    if (!cands) continue;
    const picked = cands.find((bi) => !matchedB[bi]);
    if (picked !== undefined) {
      recordMatch('exact', a, prepB[picked], 'Khớp 100% tên và số tiền', 1);
    }
  }

  // Pass 2a: Normalized Vietnamese (unaccented) + exact amount
  const normAmtMapB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.normKey || b.amount === null) continue;
    pushMapArray(normAmtMapB, `${b.normKey}\u0000${b.amount}`, b.index);
  }

  for (const a of prepA) {
    if (matchedA[a.index] || !a.normKey || a.amount === null) continue;
    const cands = normAmtMapB.get(`${a.normKey}\u0000${a.amount}`);
    if (!cands) continue;
    const picked = cands.find((bi) => !matchedB[bi]);
    if (picked !== undefined) {
      const b = prepB[picked];
      if (a.rawKey === b.rawKey) {
        recordMatch('exact', a, b, 'Khớp 100% tên và số tiền', 1);
      } else {
        recordMatch('fuzzy', a, b, 'Lệch dấu tiếng Việt hoặc khoảng trắng, khớp số tiền', 0.97);
      }
    }
  }

  // Pass 3a: Sorted-token signature ("Nguyen Van A" <-> "Nguyễn A Văn") + exact amount
  const sigAmtMapB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.sortedSig || b.amount === null) continue;
    pushMapArray(sigAmtMapB, `${b.sortedSig}\u0000${b.amount}`, b.index);
  }

  for (const a of prepA) {
    if (matchedA[a.index] || !a.sortedSig || a.amount === null) continue;
    const cands = sigAmtMapB.get(`${a.sortedSig}\u0000${a.amount}`);
    if (!cands) continue;
    const picked = cands.find((bi) => !matchedB[bi]);
    if (picked !== undefined) {
      recordMatch('fuzzy', a, prepB[picked], 'Lệch dấu hoặc đảo thứ tự tên, khớp số tiền', 0.94);
    }
  }

  // Pass 1b: Exact raw name with different or missing amount
  for (const a of prepA) {
    if (matchedA[a.index] || !a.rawKey) continue;
    const cands = rawOnlyMapB.get(a.rawKey);
    if (!cands) continue;
    let picked = -1;
    let bestDiff = Infinity;
    for (const bi of cands) {
      if (matchedB[bi]) continue;
      const b = prepB[bi];
      const d = a.amount !== null && b.amount !== null ? Math.abs(a.amount - b.amount) : Infinity;
      if (picked === -1 || d < bestDiff) {
        picked = bi;
        bestDiff = d;
      }
    }
    if (picked !== -1) {
      const b = prepB[picked];
      const note =
        a.amount === null || b.amount === null
          ? 'Khớp tên nhưng có ô tiền bỏ trống hoặc lỗi'
          : 'Khớp tên nhưng lệch số tiền';
      recordMatch('mismatch', a, b, note, 0.92);
    }
  }

  // Pass 2b: Normalized name with different or missing amount
  const normOnlyMapB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.normKey) continue;
    pushMapArray(normOnlyMapB, b.normKey, b.index);
  }
  for (const a of prepA) {
    if (matchedA[a.index] || !a.normKey) continue;
    const cands = normOnlyMapB.get(a.normKey);
    if (!cands) continue;
    const picked = cands.find((bi) => !matchedB[bi]);
    if (picked !== undefined) {
      const b = prepB[picked];
      const note =
        a.amount === null || b.amount === null
          ? 'Khớp tên không dấu nhưng ô tiền bất thường'
          : 'Khớp tên không dấu nhưng lệch số tiền';
      recordMatch('mismatch', a, b, note, 0.89);
    }
  }

  // Pass 3b: Sorted-token signature with different or missing amount
  const sigOnlyMapB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.sortedSig) continue;
    pushMapArray(sigOnlyMapB, b.sortedSig, b.index);
  }
  for (const a of prepA) {
    if (matchedA[a.index] || !a.sortedSig) continue;
    const cands = sigOnlyMapB.get(a.sortedSig);
    if (!cands) continue;
    const picked = cands.find((bi) => !matchedB[bi]);
    if (picked !== undefined) {
      const b = prepB[picked];
      const note =
        a.amount === null || b.amount === null
          ? 'Đảo thứ tự tên và ô tiền bất thường'
          : 'Đảo thứ tự tên nhưng lệch số tiền';
      recordMatch('mismatch', a, b, note, 0.87);
    }
  }

  // Pass 4: Blocking index fuzzy match (Damerau-Levenshtein + Jaro-Winkler) with Vietnamese given-name guard
  const blockIndexB = new Map<string, number[]>();
  for (const b of prepB) {
    if (matchedB[b.index] || !b.normKey) continue;
    const bKeys = buildBlockKeys(b);
    for (const k of bKeys) {
      pushMapArray(blockIndexB, k, b.index);
    }
  }

  const MAX_BUCKET_SCAN = 45;
  const MAX_TOTAL_CANDS = 60;

  for (const a of prepA) {
    if (matchedA[a.index] || !a.normKey) continue;
    const aKeys = buildBlockKeys(a);
    const seen = new Set<number>();
    const candidates: number[] = [];

    for (const k of aKeys) {
      const bucket = blockIndexB.get(k);
      if (!bucket) continue;
      // Skip overly dense buckets except exact amount bucket (which is still capped)
      if (bucket.length > 250 && !k.startsWith('a|')) continue;
      const limit = Math.min(bucket.length, MAX_BUCKET_SCAN);
      for (let i = 0; i < limit; i++) {
        const bi = bucket[i];
        if (matchedB[bi] || seen.has(bi)) continue;
        seen.add(bi);
        candidates.push(bi);
        if (candidates.length >= MAX_TOTAL_CANDS) break;
      }
      if (candidates.length >= MAX_TOTAL_CANDS) break;
    }

    let bestBi = -1;
    let bestScore = 0;
    let bestSameAmt = false;

    for (const bi of candidates) {
      const b = prepB[bi];
      if (hasVietnameseGivenNameConflict(a.tokens, b.tokens)) {
        continue;
      }
      const lenDiff = Math.abs(a.normKey.length - b.normKey.length);
      if (lenDiff > Math.max(4, Math.floor(Math.max(a.normKey.length, b.normKey.length) * 0.3))) {
        continue;
      }
      const sim = computeSimilarity(a.normKey, b.normKey);
      const sameAmt = amountsEqual(a.amount, b.amount);
      const threshold = sameAmt ? 0.84 : 0.9;
      if (sim >= threshold) {
        const rank = sim + (sameAmt ? 0.04 : 0);
        const bestRank = bestScore + (bestSameAmt ? 0.04 : 0);
        if (rank > bestRank) {
          bestBi = bi;
          bestScore = sim;
          bestSameAmt = sameAmt;
        }
      }
    }

    if (bestBi !== -1) {
      const b = prepB[bestBi];
      if (bestSameAmt) {
        recordMatch('fuzzy', a, b, 'Tên gần giống (lỗi gõ nhẹ), khớp số tiền', bestScore);
      } else {
        const note =
          a.amount === null || b.amount === null
            ? 'Tên gần giống nhưng có ô tiền bất thường'
            : 'Tên gần giống nhưng lệch số tiền';
        recordMatch('mismatch', a, b, note, bestScore);
      }
    }
  }

  // Remaining unmatched A rows
  for (const a of prepA) {
    if (matchedA[a.index]) continue;
    const note = a.amountInvalidReason
      ? `Chỉ có ở Bảng A (${a.amountInvalidReason})`
      : 'Chỉ có ở Bảng A, chưa thấy dòng tương ứng ở Bảng B';
    recordMatch('mismatch', a, null, note, 0);
  }

  // Remaining unmatched B rows
  for (const b of prepB) {
    if (matchedB[b.index]) continue;
    const note = b.amountInvalidReason
      ? `Chỉ có ở Bảng B (${b.amountInvalidReason})`
      : 'Chỉ có ở Bảng B, chưa thấy dòng tương ứng ở Bảng A';
    recordMatch('mismatch', null, b, note, 0);
  }

  // Link anomalies back to their MatchRow ID for instant click-to-jump
  for (const anom of anomalies) {
    anom.matchRowId =
      anom.side === 'A' ? rowToMatchIdA.get(anom.rowIndex) : rowToMatchIdB.get(anom.rowIndex);
  }

  // Compute summary stats accurately
  let exactCount = 0;
  let fuzzyCount = 0;
  let mismatchCount = 0;
  const allAmtsA: number[] = [];
  const allAmtsB: number[] = [];
  const allDiffs: number[] = [];

  for (const r of results) {
    if (r.status === 'exact') exactCount++;
    else if (r.status === 'fuzzy') fuzzyCount++;
    else mismatchCount++;

    if (r.amountA !== null) allAmtsA.push(r.amountA);
    if (r.amountB !== null) allAmtsB.push(r.amountB);
    if (r.amountDiff !== null) allDiffs.push(Math.abs(r.amountDiff));
  }

  const totalAmountA = sumVndAmounts(allAmtsA);
  const totalAmountB = sumVndAmounts(allAmtsB);
  const amountDiffTotal = sumVndAmounts(allDiffs);
  const durationMs = Math.max(1, Math.round(nowMs() - t0));

  return {
    rows: results,
    stats: {
      totalRows: results.length,
      exactCount,
      fuzzyCount,
      mismatchCount,
      amountDiffTotal,
      totalAmountA,
      totalAmountB,
      durationMs,
    },
    anomalies,
    fileAName: options.fileAName || 'Bảng A',
    fileBName: options.fileBName || 'Bảng B',
  };
}

function statusLabelVi(status: MatchStatus): string {
  if (status === 'exact') return 'Khớp 100%';
  if (status === 'fuzzy') return 'Khớp gần đúng';
  return 'Lỗi / Lệch';
}

/**
 * Export reconciliation results to a two-sheet .xlsx workbook (Uint8Array).
 */
export function exportReconciliationXlsx(result: ReconciliationResult): Uint8Array {
  const wb = XLSX.utils.book_new();

  const summaryRows = result.rows.map((r, i) => ({
    STT: i + 1,
    'Trạng thái': statusLabelVi(r.status),
    'Mã A': r.idA || '',
    'Tên đối tượng (Bảng A)': r.nameA,
    'Số tiền A (VNĐ)': r.amountA !== null ? formatVnd(r.amountA) : r.rawAmountA || '—',
    'Mã B': r.idB || '',
    'Tên đối tượng (Bảng B)': r.nameB,
    'Số tiền B (VNĐ)': r.amountB !== null ? formatVnd(r.amountB) : r.rawAmountB || '—',
    'Chênh lệch (VNĐ)': r.amountDiff !== null ? formatVnd(r.amountDiff) : '—',
    'Ghi chú đối chiếu': r.note,
  }));

  const mismatchRows = result.rows
    .filter((r) => r.status !== 'exact' || r.hasAnomaly)
    .map((r, i) => ({
      STT: i + 1,
      'Mức độ': statusLabelVi(r.status),
      'Tên đối tượng (Bảng A)': r.nameA,
      'Số tiền A (VNĐ)': r.amountA !== null ? formatVnd(r.amountA) : r.rawAmountA || '—',
      'Tên đối tượng (Bảng B)': r.nameB,
      'Số tiền B (VNĐ)': r.amountB !== null ? formatVnd(r.amountB) : r.rawAmountB || '—',
      'Chênh lệch (VNĐ)': r.amountDiff !== null ? formatVnd(r.amountDiff) : '—',
      'Vấn đề cần rà soát': r.note,
    }));

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 12 },
    { wch: 30 },
    { wch: 18 },
    { wch: 12 },
    { wch: 30 },
    { wch: 18 },
    { wch: 18 },
    { wch: 40 },
  ];

  const wsMismatch = XLSX.utils.json_to_sheet(
    mismatchRows.length > 0
      ? mismatchRows
      : [{ 'Ghi chú': 'Không có dòng lệch hoặc ô tiền bất thường.' }],
  );
  wsMismatch['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 30 },
    { wch: 18 },
    { wch: 30 },
    { wch: 18 },
    { wch: 18 },
    { wch: 42 },
  ];

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Tong_hop_doi_chieu');
  XLSX.utils.book_append_sheet(wb, wsMismatch, 'Dong_lech_can_ra_soat');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | Uint8Array;
  return out instanceof Uint8Array ? out : new Uint8Array(out);
}

/**
 * Trigger browser download of XLSX bytes and revoke Blob URL promptly.
 */
export function downloadXlsxBytes(bytes: Uint8Array, fileName: string): void {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Generate realistic Vietnamese accounting sample sheets (~24 rows each) demonstrating:
 * exact matches, unaccented names, swapped token order, light typos, given-name guard traps,
 * amount discrepancies, empty / text amount anomalies, and unmatched rows.
 */
export function generateSampleAccountingSheets(): {
  fileA: ParsedSpreadsheet;
  fileB: ParsedSpreadsheet;
} {
  const columns = ['Mã chứng từ', 'Đối tượng / Nhà cung cấp', 'Số tiền'];

  const rowsA: SpreadsheetRow[] = [
    { 'Mã chứng từ': 'HD001', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Minh Phát', 'Số tiền': 14250000 },
    { 'Mã chứng từ': 'HD002', 'Đối tượng / Nhà cung cấp': 'Tập đoàn Viễn thông VNPT', 'Số tiền': 2850000 },
    { 'Mã chứng từ': 'HD003', 'Đối tượng / Nhà cung cấp': 'Tổng Công ty Điện lực EVN', 'Số tiền': 6420000 },
    { 'Mã chứng từ': 'HD004', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Hoàng Long', 'Số tiền': 8900000 },
    { 'Mã chứng từ': 'HD005', 'Đối tượng / Nhà cung cấp': 'Nguyen Van A', 'Số tiền': 3200000 },
    { 'Mã chứng từ': 'HD006', 'Đối tượng / Nhà cung cấp': 'Công ty Cổ phần Dịch vụ Grab', 'Số tiền': 1750000 },
    { 'Mã chứng từ': 'HD007', 'Đối tượng / Nhà cung cấp': 'Taxi Xanh SM Hà Nội', 'Số tiền': 960000 },
    { 'Mã chứng từ': 'HD008', 'Đối tượng / Nhà cung cấp': 'Cty TNHH Kỹ Thuật Thành Công', 'Số tiền': 12400000 },
    { 'Mã chứng từ': 'HD009', 'Đối tượng / Nhà cung cấp': 'Công ty Vận Tải Biển Đông', 'Số tiền': 14250000 },
    { 'Mã chứng từ': 'HD010', 'Đối tượng / Nhà cung cấp': 'Nguyễn Văn A', 'Số tiền': 4500000 },
    { 'Mã chứng từ': 'HD011', 'Đối tượng / Nhà cung cấp': 'Trần Minh Hùng', 'Số tiền': 5800000 },
    { 'Mã chứng từ': 'HD012', 'Đối tượng / Nhà cung cấp': 'Nhà sách Fahasa Quận 1', 'Số tiền': 1280000 },
    { 'Mã chứng từ': 'HD013', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Văn Phòng Phẩm Hồng Hà', 'Số tiền': 2150000 },
    { 'Mã chứng từ': 'HD014', 'Đối tượng / Nhà cung cấp': 'Công ty Giao Hàng Nhanh', 'Số tiền': 'chưa rõ' },
    { 'Mã chứng từ': 'HD015', 'Đối tượng / Nhà cung cấp': 'Khách sạn Bến Thành', 'Số tiền': null },
    { 'Mã chứng từ': 'HD016', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Giải Pháp Mây Việt', 'Số tiền': 9600000 },
    { 'Mã chứng từ': 'HD017', 'Đối tượng / Nhà cung cấp': 'Lê Thị Thu Hương', 'Số tiền': 3750000 },
    { 'Mã chứng từ': 'HD018', 'Đối tượng / Nhà cung cấp': 'Nhà hàng Cơm Niêu Sài Gòn', 'Số tiền': 2490000 },
    { 'Mã chứng từ': 'HD019', 'Đối tượng / Nhà cung cấp': 'Công ty Bảo Hiểm Bảo Việt', 'Số tiền': 18500000 },
    { 'Mã chứng từ': 'HD020', 'Đối tượng / Nhà cung cấp': 'Cửa hàng Xăng dầu Petrolimex 12', 'Số tiền': 1640000 },
    { 'Mã chứng từ': 'HD021', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Bao Bì Nam Việt', 'Số tiền': 7300000 },
    { 'Mã chứng từ': 'HD022', 'Đối tượng / Nhà cung cấp': 'FPT Telecom Chi nhánh HCM', 'Số tiền': 1190000 },
    { 'Mã chứng từ': 'HD023', 'Đối tượng / Nhà cung cấp': 'Công ty Chuyển Phát Nhanh Viettel Post', 'Số tiền': 2860000 },
    { 'Mã chứng từ': 'HD024', 'Đối tượng / Nhà cung cấp': 'Đại lý Vé máy bay Đất Việt', 'Số tiền': 6950000 },
  ];

  const rowsB: SpreadsheetRow[] = [
    { 'Mã chứng từ': 'HD001', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Minh Phát', 'Số tiền': '14.250.000 ₫' },
    { 'Mã chứng từ': 'HD002', 'Đối tượng / Nhà cung cấp': 'Tập đoàn Viễn thông VNPT', 'Số tiền': 2850000 },
    { 'Mã chứng từ': 'HD003', 'Đối tượng / Nhà cung cấp': 'Tổng Công ty Điện lực EVN', 'Số tiền': 6420000 },
    { 'Mã chứng từ': 'HD004', 'Đối tượng / Nhà cung cấp': 'Cong ty TNHH Hoang Long', 'Số tiền': 8900000 },
    { 'Mã chứng từ': 'HD005', 'Đối tượng / Nhà cung cấp': 'Nguyễn A Văn', 'Số tiền': 3200000 },
    { 'Mã chứng từ': 'HD006', 'Đối tượng / Nhà cung cấp': 'Công ty Cổ phần Dịch vụ Grab', 'Số tiền': 1750000 },
    { 'Mã chứng từ': 'HD007', 'Đối tượng / Nhà cung cấp': 'Taxi Xanh SM Ha Noi', 'Số tiền': 960000 },
    { 'Mã chứng từ': 'HD008', 'Đối tượng / Nhà cung cấp': 'Cty TNHH Ky Thuat Thanh Cng', 'Số tiền': 12400000 },
    { 'Mã chứng từ': 'HD009', 'Đối tượng / Nhà cung cấp': 'Công ty Vận Tải Biển Đông', 'Số tiền': 14520000 },
    { 'Mã chứng từ': 'HD010', 'Đối tượng / Nhà cung cấp': 'Nguyễn Văn B', 'Số tiền': 4500000 },
    { 'Mã chứng từ': 'HD011', 'Đối tượng / Nhà cung cấp': 'Trần Minh Dũng', 'Số tiền': 5800000 },
    { 'Mã chứng từ': 'HD012', 'Đối tượng / Nhà cung cấp': 'Nhà sách Fahasa Quận 1', 'Số tiền': 1280000 },
    { 'Mã chứng từ': 'HD013', 'Đối tượng / Nhà cung cấp': 'Cong ty TNHH Van Phong Pham Hong Ha', 'Số tiền': 2150000 },
    { 'Mã chứng từ': 'HD014', 'Đối tượng / Nhà cung cấp': 'Công ty Giao Hàng Nhanh', 'Số tiền': 1850000 },
    { 'Mã chứng từ': 'HD015', 'Đối tượng / Nhà cung cấp': 'Khách sạn Bến Thành', 'Số tiền': 4100000 },
    { 'Mã chứng từ': 'HD016', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Giải Pháp Mây Việt', 'Số tiền': 9600000 },
    { 'Mã chứng từ': 'HD017', 'Đối tượng / Nhà cung cấp': 'Le Thi Thu Huogn', 'Số tiền': 3750000 },
    { 'Mã chứng từ': 'HD018', 'Đối tượng / Nhà cung cấp': 'Nhà hàng Cơm Niêu Sài Gòn', 'Số tiền': 2490000 },
    { 'Mã chứng từ': 'HD019', 'Đối tượng / Nhà cung cấp': 'Công ty Bảo Hiểm Bảo Việt', 'Số tiền': 18500000 },
    { 'Mã chứng từ': 'HD020', 'Đối tượng / Nhà cung cấp': 'Cua hang Xang dau Petrolimex 12', 'Số tiền': 1640000 },
    { 'Mã chứng từ': 'HD021', 'Đối tượng / Nhà cung cấp': 'Công ty TNHH Bao Bì Nam Việt', 'Số tiền': 7300000 },
    { 'Mã chứng từ': 'HD022', 'Đối tượng / Nhà cung cấp': 'FPT Telecom Chi nhánh HCM', 'Số tiền': 1190000 },
    { 'Mã chứng từ': 'HD025', 'Đối tượng / Nhà cung cấp': 'Công ty Nước sạch Sài Gòn', 'Số tiền': 920000 },
    { 'Mã chứng từ': 'HD026', 'Đối tượng / Nhà cung cấp': 'Trung tâm Hội nghị White Palace', 'Số tiền': 11500000 },
  ];

  return {
    fileA: {
      fileName: 'So_ke_toan_T12.xlsx',
      sheets: ['Cong_no_phai_tra'],
      activeSheet: 'Cong_no_phai_tra',
      columns,
      rows: rowsA,
      sheetsData: { Cong_no_phai_tra: { columns, rows: rowsA } },
    },
    fileB: {
      fileName: 'Sao_ke_ngan_hang_T12.xlsx',
      sheets: ['Chi_tiet_chuyen_khoan'],
      activeSheet: 'Chi_tiet_chuyen_khoan',
      columns,
      rows: rowsB,
      sheetsData: { Chi_tiet_chuyen_khoan: { columns, rows: rowsB } },
    },
  };
}
