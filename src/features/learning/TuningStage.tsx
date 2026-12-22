"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { AudioEngine } from "@/audio/engine";
import type { LocalizedExerciseOf } from "@/domain/lessons";
import { OPEN_STRINGS, noteName, type StringNumber } from "@/domain/music";
import type { Metrics } from "@/domain/progress";
import type { Settings } from "@/domain/user";
import { TunerView } from "@/features/tuner/TunerView";
import { Tuner, type TunerReading } from "@/game/tuner";
import { StageLayout } from "./StageLayout";

/** Tuning goes from the lowest string to the highest. */
const ORDER: StringNumber[] = [6, 5, 4, 3, 2, 1];
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
interface Props { exercise: LocalizedExerciseOf<"tuning">; engine: AudioEngine; settings: Settings; onFinish: (m: Metrics) => void }

export function TuningStage({ exercise, engine, settings, onFinish }: Props) {
  const t = useTranslations("tuning");
  // Keeps the latest callback without restarting the exercise when it changes.
  const finish = useRef(onFinish);
  useEffect(() => { finish.current = onFinish; }, [onFinish]);
  const [tuned, setTuned] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [reading, setReading] = useState<TunerReading | null>(null);

  useEffect(() => {
    const tuner = new Tuner(exercise.toleranceCents);
    const start = engine.ctx.currentTime;
    const elapsed = () => engine.ctx.currentTime - start;
    let index = 0;
    let resumeAt = 0;
    let done: ReturnType<typeof setTimeout> | undefined;
    const off = engine.on((e) => {
      if (e.type !== "pitch" || index >= ORDER.length || e.time < resumeAt) return;
      const r = tuner.push(e, ORDER[index]);
      if (!r) return;
      setReading(r);
      if (!r.locked) return;
      index++;
      setTuned(index);
      tuner.reset();
      resumeAt = e.time + 0.6; // let the tuned string fade before listening to the next one
      if (index === ORDER.length) {
        const durationSec = elapsed();
        done = setTimeout(() => finish.current({ accuracy: 1, durationSec }), 900);
      }
    });
    const timer = setInterval(() => { if (index < ORDER.length) setSeconds(Math.floor(elapsed())); }, 500);
    return () => { off(); clearInterval(timer); clearTimeout(done); };
  }, [engine, exercise]);

  const target = ORDER[Math.min(tuned, 5)];
  const name = noteName(OPEN_STRINGS[target], settings.noteNaming);
  // More than two semitones away: probably the wrong string.
  const far = reading && Math.abs(reading.cents) > 250;
  return (
    <StageLayout
      title={exercise.title} tip={exercise.tips[Math.min(tuned >> 1, exercise.tips.length - 1)] ?? exercise.description}
      accuracy={tuned / 6} progress={`${tuned}/6`}
      detail={t("time", { elapsed: clock(seconds), limit: clock(exercise.criteria.maxDurationSec ?? 180) })}
      feedback={tuned === 6 ? { text: t("ready"), tone: "ok" } : far ? { text: t("wrongString", { string: target }), tone: "warn" } : { text: t("play", { string: target, note: name }), tone: "idle" }}
    >
      <TunerView sideBySide reading={reading?.string === target || tuned === 6 ? reading : null} naming={settings.noteNaming} selected={target} tuned={new Set(ORDER.slice(0, tuned))} />
    </StageLayout>
  );
}
