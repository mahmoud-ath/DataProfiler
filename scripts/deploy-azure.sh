#!/usr/bin/env bash
#
# Deploy the Next.js static export (./out) to an Azure Storage static website.
#
# One-time setup on the storage account:
#   az storage blob service-properties update \
#     --account-name "$AZURE_STORAGE_ACCOUNT" \
#     --static-website --index-document index.html --404-document 404.html
#
# Usage:
#   bun run build
#   AZURE_STORAGE_ACCOUNT=myaccount STORAGE_SAS='?sv=...&sig=...' ./scripts/deploy-azure.sh
#
# STORAGE_SAS is optional when you already have data-plane auth (`az login`
# plus a storage data-plane role, or AZCOPY_AUTO_LOGIN_TYPE=AZCLI).
#
# azcopy is used instead of `az storage blob upload-batch` because azcopy sets
# Content-Type / Content-Encoding from the file extension; upload-batch does not,
# and browsers reject JS/CSS served as application/octet-stream.
#
set -euo pipefail

ACCOUNT="${AZURE_STORAGE_ACCOUNT:?set AZURE_STORAGE_ACCOUNT}"
SAS="${STORAGE_SAS:-}"
SOURCE_DIR="${OUT_DIR:-out}"

if [[ ! -f "$SOURCE_DIR/index.html" ]]; then
  echo "error: $SOURCE_DIR/index.html not found — run 'bun run build' first." >&2
  exit 1
fi

if ! command -v azcopy >/dev/null 2>&1; then
  echo "error: azcopy not found (https://aka.ms/downloadazcopy)" >&2
  exit 1
fi

BASE="https://${ACCOUNT}.blob.core.windows.net/\$web"

# Static host: HTML must revalidate so new deploys are picked up immediately.
azcopy sync "$SOURCE_DIR" "${BASE}${SAS}" \
  --recursive \
  --delete-destination=true \
  --exclude-path "_next" \
  --cache-control "public, max-age=0, must-revalidate"

# Content-hashed build assets: cache them for a year.
azcopy sync "${SOURCE_DIR}/_next" "${BASE}/_next${SAS}" \
  --recursive \
  --cache-control "public, max-age=31536000, immutable"

echo "deployed -> ${BASE}/"
