"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";
import type { Settings } from "@/domain/user";
import { saveSettings, type ActionError } from "@/server/actions";
import { CalibrationPanel } from "./CalibrationPanel";

export function SettingsForm({ settings }: { settings: Settings }) {
  const t = useTranslations("settings");
  const tError = useTranslations("actionErrors");
  const [values, setValues] = useState(settings);
  const [status, setStatus] = useState<"saved" | ActionError | "settingsNotSaved" | null>(null);

  /** Shows the change right away and undoes it if the server rejects it. */
  const save = async (patch: Partial<Settings>) => {
    const previous = values;
    setValues({ ...previous, ...patch });
    const result = await saveSettings(patch).catch(() => ({ ok: false as const, error: "settingsNotSaved" as const }));
    if (!result.ok) setValues(previous);
    setStatus(result.ok ? "saved" : result.error);
  };

  return (
    <main>
      <BackLink href="/" to="menu" />
      <h1>{t("title")}</h1>
      <p role="status" className={status && status !== "saved" ? "error" : "note"} style={{ minHeight: "1.6em", marginTop: "0.4rem" }}>{status && (status === "saved" ? t("saved") : tError(status))}</p>
      <div className="stack" style={{ marginTop: "0.6rem", maxWidth: "52rem" }}>
        <section className="panel stack">
          <h2>{t("playing")}</h2>
          <label className="field" style={{ maxWidth: "22rem" }}>
            <span>{t("noteNaming")}</span>
            <select value={values.noteNaming} onChange={(e) => void save({ noteNaming: e.target.value as Settings["noteNaming"] })}>
              <option value="latin">{t("latin")}</option>
              <option value="american">{t("american")}</option>
            </select>
          </label>
          <div>
            <label className="row label">
              <input type="checkbox" checked={values.metronomeSound} onChange={(e) => void save({ metronomeSound: e.target.checked })} /> {t("metronomeSound")}
            </label>
            <p className="note">{t("metronomeNote")}</p>
          </div>
        </section>
        <CalibrationPanel settings={values} onSave={save} />
      </div>
    </main>
  );
}
