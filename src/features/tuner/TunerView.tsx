"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { OPEN_STRINGS, noteName, type NoteNaming, type StringNumber } from "@/domain/music";
import type { TunerReading } from "@/game/tuner";
import { Headstock } from "./Headstock";
import css from "./tuner.module.css";

/** Cents shown on each side of the centre. */
const RANGE = 50;
/** Seconds of trace on screen. */
const TRACE_SEC = 4;
/** Pegs on each side of the headstock, top to bottom. */
const LEFT: StringNumber[] = [4, 5, 6];
const RIGHT: StringNumber[] = [3, 2, 1];

interface Props {
  reading: TunerReading | null;
  naming: NoteNaming;
  selected: StringNumber | null;
  tuned?: ReadonlySet<StringNumber>;
  onSelect?: (s: StringNumber) => void;
  /** Meter and headstock next to each other, for short screens. */
  sideBySide?: boolean;
}

/** Headstock with the six pegs and a trace of the deviation. New readings enter at the top and the trail moves down. */
export function TunerView({ reading, naming, selected, tuned, onSelect, sideBySide }: Props) {
  const t = useTranslations("tuner");
  const canvas = useRef<HTMLCanvasElement>(null);
  // The drawing loop reads the latest value from here, so it does not restart on every reading.
  const latest = useRef(reading);
  useEffect(() => { latest.current = reading; }, [reading]);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d")!;
    const trace: { t: number; cents: number; ok: boolean; s: number }[] = [];
    let seen: TunerReading | null = null;
    let raf = 0;
    const draw = (now: number) => {
      const t = now / 1000;
      const r = latest.current;
      if (r && r !== seen) trace.push({ t, cents: Math.max(-RANGE, Math.min(RANGE, r.cents)), ok: r.inTune, s: r.string });
      seen = r;
      while (trace.length && t - trace[0].t > TRACE_SEC) trace.shift();
      const dpr = devicePixelRatio || 1;
      const w = el.clientWidth, h = el.clientHeight;
      if (el.width !== Math.round(w * dpr)) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const x = (c: number) => w / 2 + (c / RANGE) * (w / 2 - 26);
      const y = (age: number) => 34 + (age / TRACE_SEC) * (h - 34);
      g.fillStyle = "rgba(70,224,140,.2)";
      g.fillRect(x(-5), 0, x(5) - x(-5), h);
      g.lineWidth = 1;
      for (let c = -RANGE; c <= RANGE; c += 10) { g.strokeStyle = c ? "#3a2450" : "#f6f1ff"; g.beginPath(); g.moveTo(x(c), 0); g.lineTo(x(c), h); g.stroke(); }
      g.lineWidth = 5; g.lineCap = "round";
      for (let i = 1; i < trace.length; i++) {
        const a = trace[i - 1], b = trace[i];
        if (b.t - a.t > 0.4 || a.s !== b.s) continue;
        g.strokeStyle = b.ok ? "#46e08c" : "#ff1f4b";
        g.globalAlpha = 1 - (t - b.t) / TRACE_SEC;
        g.beginPath(); g.moveTo(x(a.cents), y(t - a.t)); g.lineTo(x(b.cents), y(t - b.t)); g.stroke();
      }
      g.globalAlpha = 1;
      const tip = trace.at(-1);
      if (tip && t - tip.t < 1) { g.fillStyle = tip.ok ? "#46e08c" : "#ff1f4b"; g.beginPath(); g.arc(x(tip.cents), y(t - tip.t), 13, 0, 7); g.fill(); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const active = selected ?? reading?.string ?? null;
  const cents = reading ? Math.round(reading.cents) : null;
  const message = !reading ? t("idle") : reading.inTune ? t("inTune") : reading.cents < 0 ? t("flat") : t("sharp");

  const peg = (s: StringNumber) => {
    const content = <><b>{noteName(OPEN_STRINGS[s], naming)}</b><small>{t("stringOrdinal", { string: s })}</small></>;
    const props = { className: css.peg, "data-active": active === s, "data-tuned": tuned?.has(s) ?? (active === s && reading?.locked) };
    return onSelect
      ? <button key={s} {...props} aria-pressed={selected === s} aria-label={t("peg", { string: s, note: noteName(OPEN_STRINGS[s], naming) })} onClick={() => onSelect(s)}>{content}</button>
      : <div key={s} {...props}>{content}</div>;
  };

  return (
    <div className={css.tuner} data-side={sideBySide}>
      <div className={css.meter}>
        <canvas ref={canvas} aria-hidden />
        <div className={css.readout} data-ok={reading?.inTune}>
          <strong>{active ? noteName(OPEN_STRINGS[active], naming) : "–"}</strong>
          <span data-testid="cents">{cents === null ? "" : t("cents", { value: `${cents > 0 ? "+" : ""}${cents}` })}</span>
        </div>
      </div>
      <p className={css.message} data-ok={reading?.inTune} role="status">{message}</p>
      <div className={css.head}>
        <div className={css.pegs}>{LEFT.map(peg)}</div>
        <Headstock active={active} />
        <div className={css.pegs}>{RIGHT.map(peg)}</div>
      </div>
    </div>
  );
}
