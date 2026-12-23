"use client";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { BackLink } from "@/components/BackLink";
import { EMPTY_FILTERS, INSTRUMENTS, filterSongs, type Song } from "@/domain/song";
import css from "./library.module.css";

export function SongLibrary({ songs }: { songs: Song[] }) {
  const t = useTranslations("library");
  const tInstrument = useTranslations("instruments");
  const locale = useLocale();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const visible = useMemo(() => filterSongs(songs, filters), [songs, filters]);
  const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, locale));
  const set = (key: keyof typeof filters) => (e: { target: { value: string } }) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const active = Object.values(filters).some(Boolean);

  const select = (key: "genre" | "year" | "instrument", label: string, options: [string, string][]) => (
    <label className="field">
      <span>{label}</span>
      <select value={filters[key]} onChange={set(key)}>
        <option value="">{t("all")}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  /** Options whose value is also their text. */
  const same = (v: string[]) => v.map((x): [string, string] => [x, x]);

  return (
    <main>
      <BackLink href="/" to="menu" />
      <h1>{t("title")}</h1>
      <p className="lead">{t("lead")}</p>
      <form className={css.filters} role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="field"><span>{t("songTitle")}</span><input value={filters.title} onChange={set("title")} /></label>
        <label className="field"><span>{t("artist")}</span><input value={filters.artist} onChange={set("artist")} /></label>
        {select("genre", t("genre"), same(unique(songs.map((s) => s.genre))))}
        {select("year", t("year"), same(unique(songs.map((s) => String(s.year)))))}
        {select("instrument", t("instrument"), INSTRUMENTS.map((i) => [i, tInstrument(i)]))}
      </form>
      <div className={css.count}>
        <p className="note" role="status">{t("count", { visible: visible.length, total: songs.length })}</p>
        {active && <button className="btn" onClick={() => setFilters(EMPTY_FILTERS)}>{t("clearFilters")}</button>}
      </div>
      {visible.length ? (
        <div className={css.scroll}>
          <table className={css.table}>
            <thead><tr><th>{t("songTitle")}</th><th>{t("artist")}</th><th>{t("genre")}</th><th>{t("year")}</th><th>{t("instruments")}</th></tr></thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.title}</th><td>{s.artist}</td><td>{s.genre}</td><td>{s.year}</td>
                  <td>{s.instruments.map((i) => tInstrument(i)).join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="panel">{t("empty")}</p>
      )}
    </main>
  );
}
