"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { CourseId, LocalizedExercise, LocalizedExerciseOf, LocalizedLesson } from "@/domain/lessons";
import { evaluate, type Check, type Metrics } from "@/domain/progress";
import type { Settings } from "@/domain/user";
import { useAudioEngine } from "@/features/audio/useAudioEngine";
import { saveResult, type ActionError } from "@/server/actions";
import { FindStringStage } from "./FindStringStage";
import { HighwayStage } from "./HighwayStage";
import css from "./player.module.css";
import { TuningStage } from "./TuningStage";

type SaveError = ActionError | "resultNotSaved";
/** ready: exercise introduction · playing: exercise in progress · result: score and next steps */
type View = { name: "ready" } | { name: "playing" } | { name: "result"; metrics: Metrics; saving: boolean; error?: SaveError };

export function LessonPlayer({ courseId, lesson, settings, initialPassed }: { courseId: CourseId; lesson: LocalizedLesson; settings: Settings; initialPassed: string[] }) {
  const t = useTranslations("player");
  const tAudio = useTranslations("audioErrors");
  const audio = useAudioEngine();
  const [passed, setPassed] = useState(() => new Set(initialPassed));
  // Start at the first exercise that has not been passed.
  const [index, setIndex] = useState(() => Math.max(0, lesson.exercises.findIndex((e) => !initialPassed.includes(e.id))));
  const [view, setView] = useState<View>({ name: "ready" });
  const exercise = lesson.exercises[index];
  const lessonDone = lesson.exercises.every((e) => !e.required || passed.has(e.id));

  const go = (i: number) => { setIndex(i); setView({ name: "ready" }); };
  const play = async () => {
    if (exercise.type !== "checklist" && !(await audio.start())) return;
    setView({ name: "playing" });
  };
  const finish = async (metrics: Metrics) => {
    setView({ name: "result", metrics, saving: true });
    const result = await saveResult(lesson.id, exercise.id, metrics).catch(() => ({ ok: false as const, error: "resultNotSaved" as const }));
    if (result.ok && evaluate(exercise, metrics).passed) setPassed((p) => new Set(p).add(exercise.id));
    setView({ name: "result", metrics, saving: false, error: result.ok ? undefined : result.error });
  };

  return (
    <main className="wide">
      <nav className={css.steps} aria-label={t("exercises")}>
        <Link href={`/learning/${courseId}`} className={css.exit}>← {t("exit")}</Link>
        <ol>
          {lesson.exercises.map((e, i) => (
            <li key={e.id}>
              <button aria-current={i === index ? "step" : undefined} data-passed={passed.has(e.id)} disabled={view.name === "playing"} onClick={() => go(i)}>
                {passed.has(e.id) && <span aria-label={t("passedMark")}>✓ </span>}{e.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {view.name === "playing" && exercise.type === "checklist" && <Checklist exercise={exercise} onFinish={finish} />}
      {view.name === "playing" && audio.engine && exercise.type === "tuning" && <TuningStage exercise={exercise} engine={audio.engine} settings={settings} onFinish={finish} />}
      {view.name === "playing" && audio.engine && exercise.type === "find-string" && <FindStringStage exercise={exercise} engine={audio.engine} settings={settings} onFinish={finish} />}
      {view.name === "playing" && audio.engine && exercise.type === "highway" && <HighwayStage exercise={exercise} engine={audio.engine} settings={settings} onFinish={finish} />}

      {view.name === "ready" && (
        <section className={`panel stack ${css.card}`}>
          <h1>{exercise.title}</h1>
          <p>{exercise.description}</p>
          {!exercise.required && <p className="note">{t("optional")}</p>}
          {exercise.type === "highway" && exercise.mode === "tempo" && settings.roundTripMs === null && (
            <p className="notice">{t.rich("notCalibrated", { link: (text) => <Link href="/settings">{text}</Link> })}</p>
          )}
          {audio.error && <p className="error" role="alert">{tAudio(audio.error)}</p>}
          <div className="row">
            <button className="btn primary" disabled={audio.starting} onClick={() => void play()}>{audio.starting ? t("connecting") : t("start")}</button>
            {index + 1 < lesson.exercises.length && !exercise.required && <button className="btn" onClick={() => go(index + 1)}>{t("skip")}</button>}
          </div>
          {exercise.type !== "checklist" && !audio.engine && <p className="note">{t("micPermission")}</p>}
        </section>
      )}

      {view.name === "result" && (
        <Result exercise={exercise} metrics={view.metrics} saving={view.saving} error={view.error}>
          {index + 1 < lesson.exercises.length && <button className="btn primary" onClick={() => go(index + 1)}>{t("nextExercise")}</button>}
          <button className={`btn ${index + 1 < lesson.exercises.length || lessonDone ? "" : "primary"}`} onClick={() => void play()}>{t("repeat")}</button>
          <Link className={`btn ${lessonDone && index + 1 === lesson.exercises.length ? "primary" : ""}`} href={`/learning/${courseId}`}>{t("backToPath")}</Link>
          {lessonDone && !view.saving && <p className={css.done}>{t("lessonDone")}</p>}
        </Result>
      )}
    </main>
  );
}

/** Every point must be ticked. It is self-assessed, so it always scores 100 %. */
function Checklist({ exercise, onFinish }: { exercise: LocalizedExerciseOf<"checklist">; onFinish: (m: Metrics) => void }) {
  const t = useTranslations("player");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const toggle = (i: number) => setChecked((s) => { const n = new Set(s); if (!n.delete(i)) n.add(i); return n; });
  return (
    <section className={`panel stack ${css.card}`}>
      <h1>{exercise.title}</h1>
      {exercise.items.map((item, i) => (
        <label key={item} className={css.check}><input type="checkbox" checked={checked.has(i)} onChange={() => toggle(i)} />{item}</label>
      ))}
      <div className="row"><button className="btn primary" disabled={checked.size < exercise.items.length} onClick={() => onFinish({ accuracy: 1 })}>{t("checklistDone")}</button></div>
    </section>
  );
}

/** Puts a pass criterion into words. */
function useCheckLabel() {
  const t = useTranslations("checks");
  return ({ kind, value, limit }: Check) => {
    switch (kind) {
      // Rounded down, so 89.9 % never shows as a passing 90 %.
      case "accuracy": return t("accuracy", { value: Math.floor((value ?? 0) * 100), limit: Math.round(limit * 100) });
      case "volumeSpread": return value === undefined ? t("volumeSpreadNoData", { limit }) : t("volumeSpread", { value, limit });
      case "duration": return value === undefined ? t("durationNoData", { limit }) : t("duration", { value: Math.round(value), limit });
    }
  };
}

function Result({ exercise, metrics, saving, error, children }: { exercise: LocalizedExercise; metrics: Metrics; saving: boolean; error?: SaveError; children: React.ReactNode }) {
  const t = useTranslations("player");
  const tError = useTranslations("actionErrors");
  const checkLabel = useCheckLabel();
  const { passed, checks } = evaluate(exercise, metrics);
  return (
    <section className={`panel stack ${css.card}`} data-testid="result" data-passed={passed}>
      <h1>{passed ? t("passed") : t("failed")}</h1>
      <p className={css.big}>{t("score", { percent: Math.floor(metrics.accuracy * 100) })}</p>
      <ul className={css.checks}>{checks.map((c) => <li key={c.kind} data-ok={c.ok}>{c.ok ? "✓" : "✗"} {checkLabel(c)}</li>)}</ul>
      <p className={error ? "error" : "note"} role="status">{saving ? t("saving") : error ? tError(error) : t("saved")}</p>
      <div className="row">{children}</div>
    </section>
  );
}
