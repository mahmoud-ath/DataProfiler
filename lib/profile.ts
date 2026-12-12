export type ColumnType = "integer" | "number" | "boolean" | "date" | "string" | "empty";

export type Bucket = { label: string; count: number };

export type ColumnProfile = {
  name: string;
  type: ColumnType;
  missing: number;
  missingPct: number;
  unique: number;
  top: Bucket[];
  histogram: Bucket[];
  numeric?: { min: number; max: number; mean: number; median: number; std: number };
  dateRange?: { min: string; max: string };
};

export type Profile = {
  rowCount: number;
  columnCount: number;
  duplicateRows: number;
  missingCells: number;
  totalCells: number;
  missingPct: number;
  columns: ColumnProfile[];
};

const MISSING_VALUES = new Set(["", "na", "n/a", "null", "nan", "none", "nil"]);

const INT_RE = /^[+-]?\d+$/;
const NUM_RE = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
const BOOL_RE = /^(true|false|yes|no|y|n|t|f)$/i;
const DATE_RE =
  /^(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{4}|\d{4}\/\d{1,2}\/\d{1,2})([T ]\d{1,2}:\d{2}(:\d{2})?.*)?$/;

export function isMissing(value: string): boolean {
  return MISSING_VALUES.has(value.trim().toLowerCase());
}

export function inferType(values: string[]): ColumnType {
  const present = values.filter((v) => !isMissing(v));
  if (present.length === 0) return "empty";

  if (present.every((v) => INT_RE.test(v.trim()))) return "integer";
  if (present.every((v) => NUM_RE.test(v.trim()))) return "number";
  if (present.every((v) => BOOL_RE.test(v.trim()))) return "boolean";
  if (
    present.every((v) => DATE_RE.test(v.trim()) && !Number.isNaN(Date.parse(v.trim())))
  ) {
    return "date";
  }
  return "string";
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function numericStats(nums: number[]) {
  const sorted = [...nums].sort((a, b) => a - b);
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
  return {
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean,
    median: median(sorted),
    std: Math.sqrt(variance),
  };
}

function numericHistogram(nums: number[], bins = 10): Bucket[] {
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  if (min === max) return [{ label: fmtNum(min), count: nums.length }];

  const step = (max - min) / bins;
  const counts = new Array(bins).fill(0);
  for (const n of nums) {
    const idx = Math.min(bins - 1, Math.floor((n - min) / step));
    counts[idx]++;
  }
  return counts.map((count, i) => ({
    label: `${fmtNum(min + i * step)} – ${fmtNum(min + (i + 1) * step)}`,
    count,
  }));
}

function topValues(values: string[], limit = 8): Bucket[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

function dateHistogram(values: string[]): Bucket[] {
  const counts = new Map<string, number>();
  for (const v of values) {
    const d = new Date(v.trim());
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, count]) => ({ label, count }));
}

export function fmtNum(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return n.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function profileData(headers: string[], rows: string[][]): Profile {
  const rowCount = rows.length;

  const seen = new Set<string>();
  let duplicateRows = 0;
  let missingCells = 0;

  for (const row of rows) {
    const key = JSON.stringify(row);
    if (seen.has(key)) duplicateRows++;
    else seen.add(key);
    for (const cell of row) if (isMissing(cell)) missingCells++;
  }

  const columns: ColumnProfile[] = headers.map((name, colIndex) => {
    const raw = rows.map((r) => r[colIndex] ?? "");
    const present = raw.filter((v) => !isMissing(v));
    const type = inferType(present);
    const missing = rowCount - present.length;

    const base: ColumnProfile = {
      name,
      type,
      missing,
      missingPct: rowCount ? (missing / rowCount) * 100 : 0,
      unique: new Set(present.map((v) => v.trim())).size,
      top: [],
      histogram: [],
    };

    if (type === "integer" || type === "number") {
      const nums = present.map((v) => Number(v.trim())).filter((n) => Number.isFinite(n));
      if (nums.length) {
        base.numeric = numericStats(nums);
        base.histogram = numericHistogram(nums);
      }
    } else if (type === "date") {
      base.histogram = dateHistogram(present);
      const times = present.map((v) => new Date(v.trim()).getTime()).sort((a, b) => a - b);
      base.dateRange = {
        min: new Date(times[0]).toISOString().slice(0, 10),
        max: new Date(times[times.length - 1]).toISOString().slice(0, 10),
      };
    } else {
      base.top = topValues(present);
    }

    return base;
  });

  const totalCells = rowCount * headers.length;

  return {
    rowCount,
    columnCount: headers.length,
    duplicateRows,
    missingCells,
    totalCells,
    missingPct: totalCells ? (missingCells / totalCells) * 100 : 0,
    columns,
  };
}
