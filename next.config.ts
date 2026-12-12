import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a fully static site into `out/` (no Node.js server at runtime),
  // suitable for Azure Blob Storage static website hosting, S3, Nginx, etc.
  output: "export",

  // Emit `/me` as `me/index.html` instead of `me.html`. Azure Blob's static
  // website endpoint serves `folder/index.html` for `folder/`, so this keeps
  // future multi-route exports working without rewrite rules.
  trailingSlash: true,

  // Cache Components and Partial Prefetching are not supported together with
  // a static export, so they must stay disabled.
  // cacheComponents: true,
  // partialPrefetching: true,

  // A static export has no image optimizer endpoint; serve images as-is.
  images: { unoptimized: true },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
