"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { NoteNaming, StringNumber } from "@/domain/music";
import { Tuner, type TunerReading } from "@/game/tuner";
import { useAudioEngine } from "@/features/audio/useAudioEngine";
import { TunerView } from "./TunerView";

export function TunerTool({ naming }: { naming: NoteNaming }) {
  const t = useTranslations("tuner");
  const tAudio = useTranslations("audioErrors");
  const { engine, starting, error, start, stop } = useAudioEngine();
  /** String chosen by hand; null = detect it. */
  const [target, setTarget] = useState<StringNumber | null>(null);
  const [reading, setReading] = useState<TunerReading | null>(null);

  useEffect(() => {
    if (!engine) return;
    const tuner = new Tuner();
    return engine.on((e) => {
      if (e.type !== "pitch") return;
      const r = tuner.push(e, target);
      if (r) setReading(r);
    });
  }, [engine, target]);

  const choose = (s: StringNumber | null) => { setReading(null); setTarget(s); };
  return (
    <main>
      <Link href="/tools" className="back">← {t("back")}</Link>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
        <h1>{t("title")}</h1>
        <div className="row">
          <label className="row label"><input type="checkbox" checked={target === null} onChange={(e) => choose(e.target.checked ? null : 6)} /> {t("detect")}</label>
          {engine
            ? <button className="btn" onClick={() => { stop(); setReading(null); }}>{t("stop")}</button>
            : <button className="btn primary" disabled={starting} onClick={() => void start()}>{starting ? t("connecting") : t("enableMic")}</button>}
        </div>
      </div>
      {error && <p className="notice" role="alert" style={{ marginBottom: "1rem" }}>{tAudio(error)}</p>}
      <TunerView reading={engine ? reading : null} naming={naming} selected={target} onSelect={choose} />
    </main>
  );
}
