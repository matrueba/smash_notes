"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { AudioEngine } from "@/audio/engine";
import type { LocalizedExerciseOf } from "@/domain/lessons";
import { OPEN_STRINGS, noteName, type StringNumber } from "@/domain/music";
import type { Metrics } from "@/domain/progress";
import type { Settings } from "@/domain/user";
import { randomStrings } from "@/game/find-string";
import { Neck } from "./Neck";
import { StageLayout, type Feedback } from "./StageLayout";

/** Time to read the answer before the next string. */
const PAUSE_SEC = 1;
interface Props { exercise: LocalizedExerciseOf<"find-string">; engine: AudioEngine; settings: Settings; onFinish: (m: Metrics) => void }

export function FindStringStage({ exercise, engine, settings, onFinish }: Props) {
  const t = useTranslations("findString");
  const finish = useRef(onFinish);
  useEffect(() => { finish.current = onFinish; }, [onFinish]);
  const [sequence] = useState(() => randomStrings(exercise.rounds));
  const [state, setState] = useState({ index: 0, correct: 0, answered: 0 });
  /** Last answer, shown during the pause. */
  const [answer, setAnswer] = useState<{ ok: boolean; target: StringNumber } | null>(null);

  useEffect(() => {
    let index = 0;
    let correct = 0;
    let listenFrom = engine.ctx.currentTime + 0.3;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = engine.on((e) => {
      if (e.type !== "note" || e.time < listenFrom) return;
      const target = sequence[index];
      const ok = e.midi === OPEN_STRINGS[target];
      if (ok) correct++;
      listenFrom = Infinity; // only the first attempt counts
      setState({ index, correct, answered: index + 1 });
      setAnswer({ ok, target });
      timer = setTimeout(() => {
        index++;
        if (index === sequence.length) { finish.current({ accuracy: correct / sequence.length }); return; }
        listenFrom = engine.ctx.currentTime;
        setState({ index, correct, answered: index });
        setAnswer(null);
      }, PAUSE_SEC * 1000);
    });
    return () => { off(); clearTimeout(timer); };
  }, [engine, sequence]);

  const target = sequence[state.index];
  const name = (s: StringNumber) => noteName(OPEN_STRINGS[s], settings.noteNaming);
  const feedback: Feedback = !answer ? { text: t("prompt"), tone: "idle" }
    : answer.ok ? { text: t("correct"), tone: "ok" }
    : { text: t("wrong", { string: answer.target, note: name(answer.target) }), tone: "bad" };
  return (
    <StageLayout
      title={exercise.title} tip={exercise.tips[Math.min(exercise.tips.length - 1, Math.floor((state.index / sequence.length) * exercise.tips.length))] ?? exercise.description}
      accuracy={state.answered ? state.correct / state.answered : null} progress={`${state.answered}/${sequence.length}`}
      detail={t("detail")} feedback={feedback}
    >
      <Neck target={target} label={t("litString", { string: target })} stringLabel={(s) => t("stringLabel", { string: s, note: name(s) })} />
    </StageLayout>
  );
}
