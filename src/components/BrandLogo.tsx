"use client";

import { useEffect, useState } from "react";

/**
 * Shows the official JLL logo from /public/brand when the file is present
 * (SVG first, then PNG). Until it is added, a plain text label stands in.
 * The file is probed before rendering so a missing logo never shows as a
 * broken image. See public/brand/README.md.
 */
const SOURCES = ["/brand/jll-logo.svg", "/brand/jll-logo.png"];

let probe: Promise<string | null> | null = null;

function findLogo(): Promise<string | null> {
  if (!probe) {
    probe = (async () => {
      for (const src of SOURCES) {
        const ok = await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth > 0);
          img.onerror = () => resolve(false);
          img.src = src;
        });
        if (ok) return src;
      }
      return null;
    })();
  }
  return probe;
}

export default function BrandLogo({ height = 28 }: { height?: number }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    findLogo().then((found) => { if (!cancelled) setSrc(found); });
    return () => { cancelled = true; };
  }, []);

  if (!src) {
    return (
      <span
        title="Add the official logo file at public/brand/jll-logo.svg"
        style={{ fontWeight: 800, fontSize: height * 0.75, letterSpacing: "0.02em", color: "#ffffff", lineHeight: 1 }}
      >
        JLL
      </span>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="JLL" style={{ height, width: "auto", display: "block" }} />;
}
