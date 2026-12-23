"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { BackLink } from "@/components/BackLink";
import type { NoteNaming, StringNumber } from "@/domain/music";
import { Tuner, type TunerReading } from "@/game/tuner";
import { useAudioEngine } from "@/features/audio/useAudioEngine";
import { TunerView } from "./TunerView";

export function TunerTool({ naming }: { naming: NoteNaming }) {
  const t = useTranslations("tuner");
  const tAudio = useTranslations("audioErrors");
  const { engine, starting, error, start } = useAudioEngine();
  // Listens from the moment the view opens; the hook releases the microphone on the way out.
  useEffect(() => { void start(); }, [start]);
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
      <BackLink href="/tools" to="tools" />
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
        <h1>{t("title")}</h1>
        <div className="row">
          {!engine && !error && <span className="note" role="status">{t("connecting")}</span>}
          <label className="row label"><input type="checkbox" checked={target === null} onChange={(e) => choose(e.target.checked ? null : 6)} /> {t("detect")}</label>
        </div>
      </div>
      {error && (
        <div className="notice row" role="alert" style={{ marginBottom: "1rem", justifyContent: "space-between" }}>
          <p>{tAudio(error)}</p>
          <button className="btn" disabled={starting} onClick={() => void start()}>{t("retry")}</button>
        </div>
      )}
      <TunerView reading={engine ? reading : null} naming={naming} selected={target} onSelect={choose} />
    </main>
  );
}
