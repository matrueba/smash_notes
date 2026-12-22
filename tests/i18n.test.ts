import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import { LESSONS, localizeLesson, localizePhases } from "../src/domain/lessons";
import { registerSchema } from "../src/domain/user";
import { LESSON_CATALOGS, MESSAGES } from "../src/i18n/catalogs";
import { LOCALES, negotiateLocale } from "../src/i18n/config";

describe.each(LOCALES)("catalogue %s", (locale) => {
  const catalog = LESSON_CATALOGS[locale];
  it("has the text for every phase, lesson and exercise, and no extras", () => {
    expect(localizePhases(catalog)).toHaveLength(3);
    const lessons = LESSONS.map((l) => localizeLesson(l, catalog));
    expect(Object.keys(catalog.lessons).sort()).toEqual(lessons.map((l) => l.id).sort());
    for (const l of lessons) {
      expect(Object.keys(catalog.lessons[l.id].exercises).sort()).toEqual(l.exercises.map((e) => e.id).sort());
      // An empty checklist could be completed without doing anything.
      for (const e of l.exercises) if (e.type === "checklist") expect(e.items.length).toBeGreaterThan(0);
    }
  });
  it("translates the registration form errors", () => {
    const { error } = registerSchema.safeParse({ name: "", nickname: "a", birthDate: "2999-01-01" });
    expect(error!.issues.map((i) => i.message).filter((m) => !(m in MESSAGES[locale].fieldErrors))).toEqual([]);
  });
});

it("formats numbers for the locale", () => {
  const t = createTranslator({ locale: "es", messages: MESSAGES.es, namespace: "checks" });
  expect(t("volumeSpread", { value: 4, limit: 6 })).toBe("Variación de volumen: 4,0 dB (máximo 6 dB)");
});

it("picks the browser language and falls back to the default", () => {
  const pick = (header: string | null) => negotiateLocale(header, ["es", "en", "pt-BR"], "es");
  expect(pick("en-GB,en;q=0.9,es;q=0.8")).toBe("en");
  expect(pick("fr;q=0.9, en;q=0.3, es;q=0.5")).toBe("es");
  expect(pick("pt-br")).toBe("pt-BR");
  expect(pick("en;q=0, de")).toBe("es");
  expect(pick(null)).toBe("es");
});
