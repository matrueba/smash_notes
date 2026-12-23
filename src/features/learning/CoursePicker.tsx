import Link from "next/link";
import { useTranslations } from "next-intl";
import { BackLink } from "@/components/BackLink";
import { Pick } from "@/components/Pick";
import type { CourseSummary } from "@/server/queries";
import css from "./courses.module.css";

/** First learning screen: choose an instrument and see how much of its course is done. */
export function CoursePicker({ courses }: { courses: CourseSummary[] }) {
  const t = useTranslations("coursePicker");
  const tCourse = useTranslations("courses");
  return (
    <main>
      <BackLink href="/" to="menu" />
      <h1>{t("title")}</h1>
      <ul className={css.courses}>
        {courses.map(({ id, completion, completed, total }) => {
          // Rounded down, so 100 % only shows when everything is done.
          const percent = Math.floor(completion * 100 + 1e-9);
          return (
            <li key={id} className={`panel ${css.course}`}>
              {/* The pick fills up from the tip as the course advances. */}
              <span className={css.pick} aria-hidden>
                <Pick />
                <span className={css.fill} style={{ clipPath: `inset(${100 - percent}% 0 0 0)` }}><Pick /></span>
              </span>
              <div className={css.info}>
                <h2>{tCourse(id)}</h2>
                <p><strong className={css.percent} data-testid="completion">{t("percent", { percent })}</strong> {t("completed")}</p>
                <p className="note">{t("lessons", { completed, total })}</p>
                <Link className="btn primary" href={`/learning/${id}`}>
                  {percent === 100 ? t("review") : percent > 0 ? t("continue") : t("start")}<span className="sr">: {tCourse(id)}</span>
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
