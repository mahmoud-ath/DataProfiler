import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataProfiler — CSV Insights",
  description:
    "A lightweight CSV profiling tool: structure, quality issues, distributions and statistics — all in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
