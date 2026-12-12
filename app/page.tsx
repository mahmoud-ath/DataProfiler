"use client";

import { useCallback, useRef, useState } from "react";
import { parseCsv } from "@/lib/csv";
import { fmtNum, profileData, type ColumnProfile, type Profile } from "@/lib/profile";

type Data = { headers: string[]; rows: string[][] };

const TYPE_BADGE: Record<string, string> = {
  integer: "bg-info/10 text-info ring-info/25",
  number: "bg-info/10 text-info ring-info/25",
  date: "bg-violet-400/10 text-violet-300 ring-violet-400/25",
  boolean: "bg-warn/10 text-warn ring-warn/25",
  string: "bg-white/5 text-muted ring-white/10",
  empty: "bg-danger/10 text-danger ring-danger/25",
};

function Sparkline({ buckets }: { buckets: { label: string; count: number }[] }) {
  const max = Math.max(...buckets.map((b) => b.count), 1);
  return (
    <div className="flex h-4 items-end gap-[2px]">
      {buckets.map((b) => (
        <div
          key={b.label}
          title={`${b.label || "(empty)"}: ${fmtNum(b.count)}`}
          className="flex-1 rounded-[1px] bg-brand/45 transition-colors hover:bg-brand"
          style={{ height: `${Math.max(8, (b.count / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

function ColumnRow({ col }: { col: ColumnProfile }) {
  const buckets = col.histogram.length ? col.histogram : col.top;
  const filled = 100 - col.missingPct;

  const stats = col.numeric
    ? `${fmtNum(col.numeric.min)} / ${fmtNum(col.numeric.median)} / ${fmtNum(col.numeric.max)}`
    : col.dateRange
      ? `${col.dateRange.min} → ${col.dateRange.max}`
      : col.top
          .slice(0, 2)
          .map((t) => `${t.label || "—"} ${fmtNum(t.count)}`)
          .join(" · ");

  const filledTone =
    col.missingPct > 20 ? "text-danger" : col.missingPct > 0 ? "text-warn" : "text-muted/70";

  return (
    <div className="px-3.5 py-2 transition-colors hover:bg-white/[0.03]">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink" title={col.name}>
          {col.name}
        </span>
        <span
          className={`rounded px-1.5 py-px text-[10px] font-medium uppercase tracking-wide ring-1 ring-inset ${
            TYPE_BADGE[col.type]
          }`}
        >
          {col.type}
        </span>
        <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-muted">
          {fmtNum(col.unique)} uniq
        </span>
        <span className={`w-10 shrink-0 text-right text-[11px] tabular-nums ${filledTone}`}>
          {filled.toFixed(filled === 100 ? 0 : 1)}%
        </span>
      </div>
      <div className="mt-1 flex items-center gap-2">
        <div className="w-24 shrink-0">
          {buckets.length > 0 ? <Sparkline buckets={buckets} /> : <div className="h-4" />}
        </div>
        <span
          className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted/80"
          title={stats}
        >
          {stats || "no data"}
        </span>
      </div>
    </div>
  );
}

function QualityRow({
  label,
  pct,
  text,
  warn,
}: {
  label: string;
  pct: number;
  text: string;
  warn?: boolean;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12px] text-ink/85">{label}</span>
        <b className="text-[12px] font-semibold tabular-nums">{text}</b>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className={`h-full rounded-full ${warn ? "bg-warn" : "bg-brand"}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-line bg-linear-to-b from-panel-2/90 to-panel/90 px-3.5 py-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="mt-1 text-xl leading-none font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-[10px] text-muted/75">{hint}</p>
    </div>
  );
}

function Panel({
  title,
  sub,
  right,
  className,
  children,
}: {
  title: string;
  sub?: string;
  right?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-panel/90 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold">{title}</h3>
          {sub && <p className="truncate text-[10px] text-muted">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [colFilter, setColFilter] = useState("");
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const analyze = useCallback(async (text: string, name: string) => {
    setBusy(true);
    setError("");
    try {
      await new Promise((r) => setTimeout(r, 0)); // let the spinner paint
      const { headers, rows } = parseCsv(text);
      if (!headers.length) throw new Error("No columns found. Is this a valid CSV file?");
      if (!rows.length) throw new Error("The file has a header but no data rows.");
      setProfile(profileData(headers, rows));
      setData({ headers, rows });
      setFileName(name);
      setColFilter("");
      setQuery("");
    } catch (e) {
      setProfile(null);
      setData(null);
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  }, []);

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      if (file.size > 25 * 1024 * 1024) {
        setError("File is larger than 25 MB. Try a smaller sample.");
        return;
      }
      analyze(await file.text(), file.name);
    },
    [analyze],
  );

  const loadSample = useCallback(async () => {
    setBusy(true);
    const res = await fetch("/sample.csv");
    analyze(await res.text(), "sample.csv");
  }, [analyze]);

  // ---- derived numbers -------------------------------------------------
  const completePct = profile ? 100 - profile.missingPct : 0;
  const uniquePct =
    profile && profile.rowCount
      ? ((profile.rowCount - profile.duplicateRows) / profile.rowCount) * 100
      : 0;
  const populatedCols = profile ? profile.columns.filter((c) => c.missing === 0).length : 0;
  const populatedPct = profile && profile.columnCount ? (populatedCols / profile.columnCount) * 100 : 0;

  const typeCounts = new Map<string, number>();
  for (const c of profile?.columns ?? []) typeCounts.set(c.type, (typeCounts.get(c.type) ?? 0) + 1);

  const visibleCols = profile
    ? profile.columns.filter((c) => c.name.toLowerCase().includes(colFilter.toLowerCase()))
    : [];

  const q = query.trim().toLowerCase();
  const matched = data
    ? q
      ? data.rows.filter((r) => r.some((cell) => cell.toLowerCase().includes(q)))
      : data.rows
    : [];
  const preview = matched.slice(0, q ? 50 : 10);

  return (
    <div className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-5 pb-10">
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.tsv,.txt,text/csv"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* brand */}
      <header className="mb-5 flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-brand to-info text-[15px] font-black text-[#07131b]">
          D
        </div>
        <div className="min-w-0">
          <p className="text-[14px] leading-tight font-semibold">DataProfiler</p>
          <p className="text-[11px] leading-tight text-muted">CSV intelligence, in your browser</p>
        </div>
        <span className="flex-1" />
        <span className="hidden rounded-full border border-line bg-brand-dim px-2.5 py-1 text-[11px] text-brand sm:inline">
          ● 100% client-side
        </span>
      </header>

      <h1 className="text-[clamp(20px,3vw,26px)] leading-tight font-bold tracking-tight">
        Understand your data. <span className="text-brand">Before you use it.</span>
      </h1>
      <p className="mt-1 mb-4 max-w-xl text-[12px] text-muted">
        Missing values, duplicates, types and distributions at a glance — no upload, no server.
      </p>

      {/* upload */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col gap-3 rounded-xl border border-dashed bg-panel/85 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
          dragging ? "border-brand" : "border-[#456078]"
        }`}
      >
        <div>
          <h2 className="text-[13px] font-semibold">Import a CSV dataset</h2>
          <p className="text-[11px] text-muted">Choose a file or drag it here. Your data stays on this device.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadSample}
            className="rounded-lg border border-line bg-[#1b2940] px-3 py-1.5 text-[12px] font-semibold text-ink hover:brightness-110"
          >
            Load sample
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-lg border border-brand bg-brand px-3 py-1.5 text-[12px] font-semibold text-[#082018] hover:brightness-105"
          >
            {busy ? "Analyzing…" : "Choose CSV"}
          </button>
        </div>
      </section>

      <p className="mt-2 mb-3 min-h-[14px] text-[11px] text-muted">
        {error ? (
          <span className="text-danger">{error}</span>
        ) : profile ? (
          <>
            Loaded <span className="text-ink">{fileName}</span> · {fmtNum(profile.rowCount)} rows
          </>
        ) : (
          "No file selected yet."
        )}
      </p>

      {/* metrics */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Metric label="Total rows" value={profile ? fmtNum(profile.rowCount) : "—"} hint="Records detected" />
        <Metric label="Total columns" value={profile ? fmtNum(profile.columnCount) : "—"} hint="Fields in dataset" />
        <Metric label="Missing cells" value={profile ? fmtNum(profile.missingCells) : "—"} hint="Empty or null values" />
        <Metric label="Duplicate rows" value={profile ? fmtNum(profile.duplicateRows) : "—"} hint="Identical records" />
      </div>

      {/* quality + column profile */}
      <div className="mt-2.5 grid gap-2.5 lg:grid-cols-[1.05fr_0.95fr]">
        <Panel title="Data quality" sub="Completeness and structure" right={<span className="text-[10px] text-muted">{profile ? `${completePct.toFixed(1)}% complete` : "—"}</span>}>
          <div className="grid gap-3 px-3.5 py-3">
            <QualityRow
              label="Completeness"
              pct={completePct}
              text={profile ? `${completePct.toFixed(1)}%` : "—"}
              warn={completePct < 95}
            />
            <QualityRow
              label="Unique records"
              pct={uniquePct}
              text={profile ? `${uniquePct.toFixed(1)}%` : "—"}
              warn={uniquePct < 99}
            />
            <QualityRow
              label="Fully populated columns"
              pct={populatedPct}
              text={profile ? `${populatedCols} / ${profile.columnCount}` : "—"}
              warn={populatedPct < 100}
            />
            <div className="flex flex-wrap gap-1.5 border-t border-line pt-2.5">
              {[...typeCounts.entries()].map(([type, n]) => (
                <span
                  key={type}
                  className={`rounded px-1.5 py-px text-[10px] font-medium uppercase tracking-wide ring-1 ring-inset ${TYPE_BADGE[type]}`}
                >
                  {type} {n}
                </span>
              ))}
              {!profile && <span className="text-[11px] text-muted">Type breakdown appears here.</span>}
            </div>
          </div>
        </Panel>

        <Panel
          title="Column profile"
          sub="Type · distinct · distribution"
          right={
            <input
              value={colFilter}
              onChange={(e) => setColFilter(e.target.value)}
              placeholder="filter…"
              disabled={!profile}
              className="w-24 rounded-md border border-line bg-[#0d1728] px-2 py-1 text-[11px] text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none disabled:opacity-50"
            />
          }
        >
          <div className="max-h-[268px] divide-y divide-line/70 overflow-auto">
            {visibleCols.map((col) => (
              <ColumnRow key={col.name} col={col} />
            ))}
            {!profile && (
              <p className="px-3.5 py-8 text-center text-[11px] text-muted">Load a CSV to inspect its columns.</p>
            )}
            {profile && visibleCols.length === 0 && (
              <p className="px-3.5 py-8 text-center text-[11px] text-muted">No columns match “{colFilter}”.</p>
            )}
          </div>
        </Panel>
      </div>

      {/* preview */}
      <Panel
        title="Data preview"
        sub={
          profile
            ? q
              ? `${fmtNum(preview.length)} of ${fmtNum(matched.length)} matching rows`
              : `First ${Math.min(10, profile.rowCount)} of ${fmtNum(profile.rowCount)} rows`
            : "First 10 rows"
        }
        className="mt-2.5"
        right={
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search rows…"
            type="search"
            disabled={!data}
            className="w-44 rounded-md border border-line bg-[#0d1728] px-2 py-1 text-[11px] text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none disabled:opacity-50"
          />
        }
      >
        {data && preview.length > 0 ? (
          <div className="max-h-64 overflow-auto">
            <table className="w-full border-collapse text-[11px] whitespace-nowrap">
              <thead>
                <tr>
                  {data.headers.map((h, i) => (
                    <th
                      key={`${h}-${i}`}
                      className="sticky top-0 border-b border-line bg-panel-2 px-3 py-1.5 text-left font-semibold text-muted"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, r) => (
                  <tr key={r} className="hover:bg-white/[0.03]">
                    {row.map((cell, c) => (
                      <td key={c} className="border-b border-line/60 px-3 py-1.5 text-ink/90 tabular-nums">
                        {cell.trim() === "" ? <span className="text-muted/40">—</span> : cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-3.5 py-8 text-center text-[11px] text-muted">
            {q ? `No rows match “${query}”.` : "Your CSV preview will appear here."}
          </p>
        )}
      </Panel>

      <footer className="mt-6 text-center text-[10px] text-[#687b94]">
        DataProfiler · Static application · Processing happens locally in your browser
      </footer>
    </div>
  );
}
