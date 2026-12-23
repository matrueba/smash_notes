"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { OPEN_STRINGS, noteName, type NoteNaming, type StringNumber } from "@/domain/music";
import type { TunerReading } from "@/game/tuner";
import { TunerRenderer } from "@/game/tuner-renderer";
import { Headstock } from "./Headstock";
import css from "./tuner.module.css";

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

/** Headstock with the six pegs and a trace of the deviation. New readings enter at the front and the trail runs away. */
export function TunerView({ reading, naming, selected, tuned, onSelect, sideBySide }: Props) {
  const t = useTranslations("tuner");
  const canvas = useRef<HTMLCanvasElement>(null);
  // The drawing loop reads the latest value from here, so it does not restart on every reading.
  const latest = useRef(reading);
  useEffect(() => { latest.current = reading; }, [reading]);

  useEffect(() => {
    let renderer: TunerRenderer;
    // Without WebGL there is no trace, but the note, the cents and the message still work.
    try { renderer = new TunerRenderer(canvas.current!); } catch { return; }
    let raf = 0;
    const draw = (now: number) => {
      renderer.render(now / 1000, latest.current);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); renderer.dispose(); };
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
