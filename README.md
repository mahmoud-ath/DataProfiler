# Data Profiler

Upload a CSV in the browser and get an instant profile of it: missing values, duplicate rows, column data types and distributions. Parsing and analysis run entirely client-side — nothing is uploaded anywhere.

## Run

```bash
bun install
bun run dev      # http://localhost:3000
```

## How it works

- `lib/csv.ts` — small CSV parser (quoted fields, escaped quotes, newlines inside quotes, auto-detected delimiter for `,` `;` `\t` `|`).
- `lib/profile.ts` — per-column type inference (`integer`, `number`, `boolean`, `date`, `string`, `empty`), missing/unique counts, numeric stats (min/median/mean/max/std), histograms for numbers and dates, top values for categories, plus duplicate-row detection.
- `app/page.tsx` — single page UI: drag & drop, summary cards, one card per column, column filter.

`public/sample.csv` is a small messy file (missing values + duplicate rows) behind the "Try a sample file" button.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · no extra runtime dependencies.
