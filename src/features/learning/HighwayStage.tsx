"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { compensationSec } from "@/audio/calibration";
import type { AudioEngine } from "@/audio/engine";
import type { LocalizedExerciseOf } from "@/domain/lessons";
import { OPEN_STRINGS, STRING_NUMBERS, noteName, type NoteNaming } from "@/domain/music";
import type { Metrics } from "@/domain/progress";
import type { Settings } from "@/domain/user";
import { COUNT_IN_BEATS, HighwayGame, type NoteStatus } from "@/game/highway";
import { HighwayRenderer } from "@/game/highway-renderer";
import { StageLayout, type Feedback } from "./StageLayout";

interface Props { exercise: LocalizedExerciseOf<"highway">; engine: AudioEngine; settings: Settings; onFinish: (m: Metrics) => void }

/** What just happened. Stored as data and put into words on render, so the game loop does not depend on the language. */
type StageEvent =
  | { type: "ready" }
  | { type: "unsupported" }
  | { type: "played"; status: NoteStatus; string: number; deltaMs: number; midi: number }
  | { type: "expired"; status: NoteStatus };

function describe(e: StageEvent, t: ReturnType<typeof useTranslations<"highway">>, naming: NoteNaming): Feedback {
  if (e.type === "ready") return { text: t("getReady"), tone: "idle" };
  if (e.type === "unsupported") return { text: t("noWebgl"), tone: "bad" };
  if (e.type === "expired") return { text: e.status === "miss" ? t("miss") : t("wrongNote"), tone: "bad" };
  switch (e.status) {
    case "hit": return { text: t("hit"), tone: "ok" };
    case "retry": return { text: t("retry"), tone: "warn" };
    case "early": return { text: t("early", { ms: Math.abs(e.deltaMs) }), tone: "warn" };
    case "late": return { text: t("late", { ms: e.deltaMs }), tone: "warn" };
    default: return { text: t("wrong", { played: noteName(e.midi, naming), string: e.string }), tone: "bad" };
  }
}

export function HighwayStage({ exercise, engine, settings, onFinish }: Props) {
  const t = useTranslations("highway");
  const canvas = useRef<HTMLCanvasElement>(null);
  const finish = useRef(onFinish);
  useEffect(() => { finish.current = onFinish; }, [onFinish]);
  const [hud, setHud] = useState({ accuracy: null as number | null, done: 0, streak: 0 });
  const [lastEvent, setLastEvent] = useState<StageEvent>({ type: "ready" });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const { ctx } = engine;
    const game = new HighwayGame(exercise);
    let renderer: HighwayRenderer;
    try {
      renderer = new HighwayRenderer(canvas.current!, game, {
        labels: STRING_NUMBERS.map((s) => `${s} ${noteName(OPEN_STRINGS[s], settings.noteNaming)}`),
        ui: getComputedStyle(document.body).getPropertyValue("--ui") || "sans-serif",
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
    } catch {
      // Without a picture there is nothing to play along with: say so instead of starting.
      const notice = requestAnimationFrame(() => setLastEvent({ type: "unsupported" }));
      return () => cancelAnimationFrame(notice);
    }
    // In wait mode there is no steady tempo to click along with.
    const sound = settings.metronomeSound && game.mode === "tempo";
    const compensation = compensationSec({ ...settings, metronomeSound: sound });
    const start = ctx.currentTime + 0.2;
    const countIn = COUNT_IN_BEATS * game.beatSec;
    const beats = COUNT_IN_BEATS + game.notes.length;
    let nextClick = 0;
    let done = 0;
    let endedAt: number | null = null;
    let raf = 0;

    const sync = () => {
      done = game.notes.filter((n) => n.status !== "pending").length;
      setHud({ accuracy: game.liveAccuracy, done, streak: game.streak });
    };

    const off = engine.on((e) => {
      if (e.type !== "note") return;
      const note = game.play(e.time - compensation - start - countIn, e.midi, e.db);
      if (!note) return;
      setLastEvent({ type: "played", status: note.status, string: note.string, deltaMs: note.deltaMs ?? 0, midi: e.midi });
      sync();
    });

    const frame = () => {
      const elapsed = Math.max(0, ctx.currentTime - start);
      game.tick(elapsed);
      if (sound) {
        // Schedule clicks slightly ahead: the audio clock plays them on time even if a frame is late.
        while (nextClick < beats && start + nextClick * game.beatSec < ctx.currentTime + 0.25) {
          engine.click(Math.max(ctx.currentTime, start + nextClick * game.beatSec), nextClick % 4 === 0);
          nextClick++;
        }
      }
      // Notes that game.tick() gave up on
      const resolved = game.notes.filter((n) => n.status !== "pending").length;
      if (resolved !== done) {
        const last = game.notes.findLast((n) => n.status !== "pending");
        if (last) setLastEvent({ type: "expired", status: last.status });
        sync();
      }
      // With sound, draw what is being heard right now, not what has just been scheduled.
      renderer.render(game.position - (sound ? engine.outputLatencyMs / 1000 : 0));
      if (game.finished) {
        endedAt ??= ctx.currentTime;
        if (ctx.currentTime - endedAt > 0.8) { finish.current(game.metrics); return; }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Suspending the audio clock pauses the whole game.
    const onState = () => setPaused(ctx.state === "suspended");
    const onHide = () => { if (document.hidden) void ctx.suspend(); };
    ctx.addEventListener("statechange", onState);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelAnimationFrame(raf);
      off();
      renderer.dispose();
      ctx.removeEventListener("statechange", onState);
      document.removeEventListener("visibilitychange", onHide);
      if (ctx.state === "suspended") void ctx.resume();
    };
  }, [engine, exercise, settings]);

  const total = exercise.notes.length;
  const tip = exercise.tips[Math.min(exercise.tips.length - 1, Math.floor((hud.done / total) * exercise.tips.length))] ?? exercise.description;
  return (
    <StageLayout
      title={exercise.title} tip={tip} accuracy={hud.accuracy} progress={`${hud.done}/${total}`}
      detail={hud.streak > 1 ? t("streak", { count: hud.streak }) : t(exercise.mode === "wait" ? "waitMode" : "tempoMode", { bpm: exercise.bpm })}
      feedback={paused ? { text: t("paused"), tone: "idle" } : describe(lastEvent, t, settings.noteNaming)}
      actions={<button className="btn" onClick={() => void (paused ? engine.ctx.resume() : engine.ctx.suspend())}>{paused ? t("resume") : t("pause")}</button>}
    >
      <canvas ref={canvas} role="img" aria-label={t("label")} />
    </StageLayout>
  );
}
