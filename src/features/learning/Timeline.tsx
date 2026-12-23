import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CourseId, LocalizedLesson, LocalizedPhase } from "@/domain/lessons";
import { BackLink } from "@/components/BackLink";
import { Pick } from "@/components/Pick";
import type { LessonState } from "@/domain/progress";
import css from "./timeline.module.css";

const LABEL = { locked: "locked", available: "available", completed: "done" } as const;
type State = LessonState<LocalizedLesson>;

/** Learning path: every phase with its lessons. */
export function Timeline({ courseId, states, phases }: { courseId: CourseId; states: State[]; phases: LocalizedPhase[] }) {
  const t = useTranslations("timeline");
  const tCourse = useTranslations("courses");
  const completed = states.filter((s) => s.status === "completed").length;
  const current = states.find((s) => s.current);
  return (
    <main>
      <BackLink href="/learning" to="instruments" />
      <h1>{t("title")}</h1>
      <p className="lead">
        {tCourse(courseId)}. {t("completed", { completed, total: states.length })}
        {current && <> {t("position", { phase: current.lesson.phase, lesson: current.lesson.number })}</>}
      </p>
      {phases.map((phase) => (
        <section key={phase.number} className={css.phase} aria-labelledby={`phase-${phase.number}`}>
          <header>
            <h2 id={`phase-${phase.number}`}>{t("phase", { number: phase.number, title: phase.title })}</h2>
            <p className="note">{phase.outcome}</p>
          </header>
          <ol className={css.track}>
            {states.filter((s) => s.lesson.phase === phase.number).map((s) => <Stop key={s.lesson.id} courseId={courseId} state={s} />)}
          </ol>
        </section>
      ))}
    </main>
  );
}

/** One lesson on the path. Locked ones are not links. */
function Stop({ courseId, state: { lesson, status, playable, current, passed, required } }: { courseId: CourseId; state: State }) {
  const t = useTranslations("timeline");
  const body = (
    <>
      <span className={css.pick} aria-hidden>
        <Pick />
        <span className={css.num}>{status === "completed" ? "✓" : lesson.number}</span>
      </span>
      <strong>{lesson.title}</strong>
      <span className={css.status}>
        {current ? t("here") : t(LABEL[status])}
        {status === "available" && passed > 0 && `, ${t("tests", { passed, required })}`}
        {status !== "locked" && !playable && `, ${t("comingSoon")}`}
      </span>
    </>
  );
  return (
    <li className={css.stop} data-status={status} data-current={current}>
      {status === "locked" ? <div>{body}</div> : <Link href={`/learning/${courseId}/${lesson.id}`}>{body}</Link>}
    </li>
  );
}
