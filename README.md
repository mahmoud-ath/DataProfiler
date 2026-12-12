# Data Profiler

Upload a CSV in the browser and get an instant profile of it: missing values, duplicate rows, column data types and distributions. Parsing and analysis run entirely client-side — nothing is uploaded anywhere.

## Run

```bash
bun install
bun run dev      # http://localhost:3000
```

## Static export (Azure Blob Storage)

`next.config.ts` sets `output: "export"`, so `bun run build` writes a fully static
site to `out/`. There is no Next.js server at runtime: no API routes, server
actions, cookies, headers/redirects or image optimization (`images.unoptimized`).
`cacheComponents` / `partialPrefetching` are intentionally disabled — they are not
supported with static exports.

Deploy to an Azure Storage static website (`$web` container):

```bash
# once
az storage blob service-properties update --account-name <acct> \
  --static-website --index-document index.html --404-document 404.html

# every release
bun run build
AZURE_STORAGE_ACCOUNT=<acct> STORAGE_SAS='?sv=...&sig=...' bun run deploy
```

The URL is `https://<acct>.z13.web.core.windows.net/`. The script uses `azcopy`
so Content-Type headers are set correctly and hashed `_next` assets get a
one-year immutable cache while HTML always revalidates.

## How it works

- `lib/csv.ts` — small CSV parser (quoted fields, escaped quotes, newlines inside quotes, auto-detected delimiter for `,` `;` `\t` `|`).
- `lib/profile.ts` — per-column type inference (`integer`, `number`, `boolean`, `date`, `string`, `empty`), missing/unique counts, numeric stats (min/median/mean/max/std), histograms for numbers and dates, top values for categories, plus duplicate-row detection.
- `app/page.tsx` — single page UI: drag & drop, summary cards, one card per column, column filter.

`public/sample.csv` is a small messy file (missing values + duplicate rows) behind the "Try a sample file" button.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · no extra runtime dependencies.
