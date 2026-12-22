"use client";
import { usePathname } from "next/navigation";

/** Artwork by path; the longest match wins. Any other page uses DEFAULT_ART. */
const SECTION_ART: Record<string, string> = {
  "/learning": "/art/backdrop-instruments.webp",
  "/learning/guitarra-clasica": "/art/backdrop-guitar.webp",
  "/practice": "/art/backdrop-records.webp",
  "/tools": "/art/backdrop-garage.webp",
  "/settings": "/art/backdrop-soundcheck.webp",
};
const DEFAULT_ART = "/art/backdrop.webp";

function artFor(path: string): string {
  for (let p = path; p; p = p.slice(0, p.lastIndexOf("/"))) if (p in SECTION_ART) return SECTION_ART[p];
  return DEFAULT_ART;
}

/** Fixed background. Dimmed everywhere except on the menu. */
export function Backdrop() {
  const path = usePathname();
  const art = artFor(path);
  return <div className="backdrop" data-dim={path !== "/"} style={{ backgroundImage: `url(${art})` }} aria-hidden />;
}
