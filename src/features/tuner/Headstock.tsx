"use client";
import { useEffect, useRef } from "react";
import type { StringNumber } from "@/domain/music";
import { HeadstockRenderer } from "@/game/headstock-renderer";
import css from "./tuner.module.css";

/** Headstock with the active string highlighted. Its pegs line up with the buttons on both sides. */
export function Headstock({ active }: { active: StringNumber | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const redraw = useRef<(() => void) | null>(null);
  const latest = useRef(active);

  useEffect(() => {
    const el = canvas.current!;
    // The same measures that place the buttons in tuner.module.css
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    let renderer: HeadstockRenderer;
    // Without WebGL the buttons are enough to tune.
    try { renderer = new HeadstockRenderer(el, { rowPx: 5.1 * rem, middlePx: 9.15 * rem }); } catch { return; }
    const draw = () => renderer.render(latest.current);
    redraw.current = draw;
    const observer = new ResizeObserver(draw); // also draws the first time
    observer.observe(el);
    window.addEventListener("resize", draw); // zoom and screen changes alter the density, not the size
    return () => { observer.disconnect(); window.removeEventListener("resize", draw); redraw.current = null; renderer.dispose(); };
  }, []);

  useEffect(() => { latest.current = active; redraw.current?.(); }, [active]);

  return <canvas ref={canvas} className={css.wood} aria-hidden />;
}
