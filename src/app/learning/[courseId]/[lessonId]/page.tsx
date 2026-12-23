import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BackLink } from "@/components/BackLink";
import { getCourse } from "@/domain/lessons";
import { getLessonCatalog, getTimeline } from "@/server/queries";
import css from "@/features/learning/intro.module.css";

type Props = PageProps<"/learning/[courseId]/[lessonId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lessonId }, catalog] = await Promise.all([params, getLessonCatalog()]);
  return { title: catalog.lessons[lessonId]?.title };
}

export default async function LessonIntroPage({ params }: Props) {
  const { courseId, lessonId } = await params;
  const course = getCourse(courseId);
  if (!course) notFound();
  const state = (await getTimeline(course)).states.find((s) => s.lesson.id === lessonId);
  if (!state) notFound();
  if (state.status === "locked") redirect(`/learning/${course.id}`);
  const { lesson, playable } = state;
  const t = await getTranslations("intro");
  return (
    <main>
      <BackLink href={`/learning/${course.id}`} to="path" />
      <h1 className={css.title}>{lesson.title}</h1>
      <p className="lead">{t("lead", { number: lesson.number, summary: lesson.summary })}</p>
      <div className={css.columns}>
        <section className="panel">
          <h2>{t("theory")}</h2>
          <ul className={css.list}>{lesson.theory.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
        <section className="panel">
          <h2>{t("goals")}</h2>
          <ul className={css.list}>{lesson.goals.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      </div>
      {!playable && <p className="notice">{t("planned")}</p>}
      <div className={`row ${css.actions}`}>
        {playable && <Link className="btn primary" href={`/learning/${course.id}/${lesson.id}/play`}>{t("next")}</Link>}
        <Link className="btn" href={`/learning/${course.id}`}>{t("cancel")}</Link>
      </div>
    </main>
  );
}
