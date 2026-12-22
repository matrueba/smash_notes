import { useTranslations } from "next-intl";
import css from "./player.module.css";

export interface Feedback { text: string; tone: "ok" | "warn" | "bad" | "idle" }

interface Props {
  title: string;
  tip: string;
  /** 0..1, or null if there is nothing to measure yet. */
  accuracy: number | null;
  detail: string;
  progress: string;
  feedback: Feedback;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/** Learning screen: tutor and performance on top, instrument below. */
export function StageLayout({ title, tip, accuracy, detail, progress, feedback, actions, children }: Props) {
  const t = useTranslations("stage");
  return (
    <div className={css.stage}>
      <section className={css.tutor} aria-label={t("tutor")}>
        <div className={css.lesson}>
          <h2>{title}</h2>
          <p>{tip}</p>
          {actions && <div className="row">{actions}</div>}
        </div>
        <p className={css.feedback} data-tone={feedback.tone} data-testid="feedback" role="status">{feedback.text}</p>
        <dl className={css.score}>
          <div><dt>{t("accuracy")}</dt><dd data-testid="accuracy">{accuracy === null ? "–" : t("accuracyValue", { percent: Math.floor(accuracy * 100) })}</dd></div>
          <div><dt>{t("progress")}</dt><dd data-testid="progress">{progress}</dd></div>
          <p className="note">{detail}</p>
        </dl>
      </section>
      <section className={css.instrument} aria-label={t("instrument")}>{children}</section>
    </div>
  );
}
