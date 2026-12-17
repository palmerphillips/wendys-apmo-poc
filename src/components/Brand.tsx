"use client";

import { useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
// First match wins. Replace logo.jpeg with an official SVG/PNG if one becomes available.
const LOGO_CANDIDATES = [`${BASE}/brand/logo.jpeg`, `${BASE}/brand/logo.svg`, `${BASE}/brand/logo.png`];

/** Shows the official logo if one has been dropped into public/brand, otherwise a text wordmark. */
export function BrandMark({ className = "h-12 w-auto" }: { className?: string }) {
  const [idx, setIdx] = useState(0);
  if (idx >= LOGO_CANDIDATES.length) {
    return <div className="text-xs font-black uppercase tracking-[0.2em] text-brand">Wendy&apos;s</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={LOGO_CANDIDATES[idx]} alt="Wendy's" className={className} onError={() => setIdx(idx + 1)} />;
}
