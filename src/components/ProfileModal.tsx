"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { loginUser, registerUser, type ActionResult } from "@/server/actions";
import type { PublicUser } from "@/server/queries";

type Failure = Extract<ActionResult, { ok: false }>;

/** Cannot be closed without an active user: a profile must be created or chosen. */
export function ProfileModal({ user, users, onClose }: { user: PublicUser | null; users: PublicUser[]; onClose: () => void }) {
  const t = useTranslations("profile");
  const tError = useTranslations("actionErrors");
  const tField = useTranslations("fieldErrors");
  const ref = useRef<HTMLDialogElement>(null);
  const [registering, setRegistering] = useState(users.length === 0);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) onClose();
      else setFailure(result);
    });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "");
    run(() => registerUser({ name: get("name"), nickname: get("nickname"), birthDate: get("birthDate") }));
  };

  const field = (name: "name" | "nickname" | "birthDate", label: string, props: React.ComponentProps<"input">) => {
    const error = failure?.fields?.[name];
    return (
      <label className="field">
        <span>{label}</span>
        <input name={name} required aria-invalid={!!error} aria-describedby={`${name}-error`} {...props} />
        <span id={`${name}-error`} className="error" hidden={!error}>{error && tField(error)}</span>
      </label>
    );
  };

  return (
    <dialog ref={ref} className="modal" aria-labelledby="profile-title"
      onCancel={(e) => { e.preventDefault(); if (user) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && user) onClose(); }}>
      {registering ? (
        <form onSubmit={submit}>
          <h2 id="profile-title">{t("createTitle")}</h2>
          {field("name", t("name"), { autoComplete: "name", maxLength: 60, autoFocus: true })}
          {field("nickname", t("nickname"), { autoComplete: "off", minLength: 2, maxLength: 20 })}
          {field("birthDate", t("birthDate"), { type: "date", min: "1900-01-01" })}
          {failure && !failure.fields && <p className="error" role="alert">{tError(failure.error)}</p>}
          <div className="row">
            <button className="btn primary" disabled={pending}>{pending ? t("creating") : t("create")}</button>
            {users.length > 0 && <button type="button" className="btn" onClick={() => { setFailure(null); setRegistering(false); }}>{t("back")}</button>}
          </div>
        </form>
      ) : (
        <>
          <h2 id="profile-title">{t("pickTitle")}</h2>
          <ul className="profiles">
            {users.map((u) => (
              <li key={u.id}>
                <button disabled={pending} aria-current={u.id === user?.id} onClick={() => run(() => loginUser(u.id))}>
                  <span className="avatar" aria-hidden>{u.nickname[0]}</span>
                  <span><strong>{u.nickname}</strong><span className="note">{u.name}</span></span>
                </button>
              </li>
            ))}
          </ul>
          {failure && <p className="error" role="alert">{tError(failure.error)}</p>}
          <div className="row">
            <button className="btn primary" onClick={() => { setFailure(null); setRegistering(true); }}>{t("new")}</button>
            {user && <button className="btn" onClick={onClose}>{t("close")}</button>}
          </div>
        </>
      )}
    </dialog>
  );
}
