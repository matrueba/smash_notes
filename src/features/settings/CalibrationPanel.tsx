"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { analyseCalibration, type CalibrationResult } from "@/audio/calibration";
import { getMicDevice, looksLikeBluetooth, setMicDevice } from "@/audio/engine";
import type { Settings } from "@/domain/user";
import { useAudioEngine } from "@/features/audio/useAudioEngine";
import css from "./calibration.module.css";

/** Above this, a Bluetooth device is the likely cause. */
const HIGH_LATENCY_MS = 180;
const CALIBRATION_CLICKS = 10;
const CLICK_INTERVAL_SEC = 0.6;

export function CalibrationPanel({ settings, onSave }: { settings: Settings; onSave: (p: Partial<Settings>) => Promise<void> }) {
  const t = useTranslations("calibration");
  const tAudio = useTranslations("audioErrors");
  const { starting, error, start, stop } = useAudioEngine();
  const [step, setStep] = useState<number | null>(null);
  const [result, setResult] = useState<CalibrationResult | null>(null);
  const [mics, setMics] = useState<MediaDeviceInfo[]>([]);
  const [mic, setMic] = useState("");
  const [micLabel, setMicLabel] = useState("");
  /** Slider value while dragging; null when it matches the saved setting. */
  const [manual, setManual] = useState<number | null>(null);

  // Device names are only available once microphone access is granted.
  const refreshMics = async () => {
    const devices = await navigator.mediaDevices?.enumerateDevices().catch(() => []);
    setMics((devices ?? []).filter((d) => d.kind === "audioinput" && d.deviceId));
    setMic(getMicDevice());
  };
  useEffect(() => {
    let alive = true;
    void navigator.mediaDevices?.enumerateDevices().then((d) => {
      if (!alive) return;
      setMics(d.filter((x) => x.kind === "audioinput" && x.deviceId));
      setMic(getMicDevice());
    }, () => {});
    return () => { alive = false; };
  }, []);

  /** Plays the clicks, records when the microphone hears them and saves the measured delay. */
  const calibrate = async () => {
    setResult(null);
    const engine = await start();
    if (!engine) return;
    setMicLabel(engine.micLabel);
    void refreshMics();
    const onsets: number[] = [];
    engine.on((e) => { if (e.type === "onset") onsets.push(e.time); });
    const first = engine.ctx.currentTime + 1;
    const clicks = Array.from({ length: CALIBRATION_CLICKS }, (_, i) => first + i * CLICK_INTERVAL_SEC);
    clicks.forEach((t) => engine.click(t));
    const end = clicks[clicks.length - 1] + 0.7;
    // The timer only refreshes the dots; all measuring uses the audio clock.
    while (engine.ctx.state === "running" && engine.ctx.currentTime < end) {
      setStep(clicks.filter((t) => t <= engine.ctx.currentTime).length);
      await new Promise((r) => setTimeout(r, 80));
    }
    if (engine.ctx.state === "closed") return; // the user left the page
    const outputMs = Math.round(engine.outputLatencyMs);
    const measured = analyseCalibration(clicks, onsets);
    stop();
    setStep(null);
    setResult(measured);
    if (measured.ok) await onSave({ roundTripMs: measured.roundTripMs, outputMs: Math.min(outputMs, measured.roundTripMs) });
  };

  const running = starting || step !== null;
  const value = manual ?? settings.roundTripMs ?? 0;
  const commitManual = () => {
    if (manual === null) return;
    void onSave({ roundTripMs: manual, outputMs: Math.min(settings.outputMs, manual) }).then(() => setManual(null));
  };

  return (
    <section className="panel stack">
      <h2>{t("title")}</h2>
      <p>{t("intro")}</p>
      <p className="notice">{t.rich("avoidBluetooth", { strong: (text) => <strong>{text}</strong> })}</p>
      <label className="field" style={{ maxWidth: "26rem" }}>
        <span>{t("mic")}</span>
        <select value={mic} disabled={running} onChange={(e) => { setMic(e.target.value); setMicDevice(e.target.value); setMicLabel(""); }}>
          <option value="">{t("defaultMic")}</option>
          {mics.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || t("unnamedMic", { number: i + 1 })}</option>)}
        </select>
      </label>
      <p className="note">{t("prepare")}</p>
      <div className="row">
        <button className="btn primary" disabled={running} onClick={() => void calibrate()}>
          {running ? t("listening") : settings.roundTripMs === null ? t("calibrate") : t("recalibrate")}
        </button>
        <div className={css.dots} aria-hidden>{Array.from({ length: CALIBRATION_CLICKS }, (_, i) => <i key={i} data-on={step !== null && i < step} />)}</div>
      </div>
      <div role="status" className="stack">
        {error && <p className="error">{tAudio(error)}</p>}
        {result && !result.ok && <p className="error">{t(result.reason)}</p>}
        {result?.ok && <p className={css.ok}>{t("result", { roundTrip: result.roundTripMs, spread: result.spreadMs })}</p>}
        {looksLikeBluetooth(micLabel) && <p className="notice">{t("looksBluetooth", { mic: micLabel })}</p>}
        {result?.ok && result.roundTripMs > HIGH_LATENCY_MS && <p className="notice">{t("highLatency")}</p>}
      </div>
      <label className="field">
        <span>{settings.roundTripMs === null && manual === null ? t("manualUnset") : t("manual", { ms: value })}</span>
        <input type="range" min={0} max={400} step={5} value={value} disabled={running}
          onChange={(e) => setManual(Number(e.target.value))} onPointerUp={commitManual} onKeyUp={commitManual} onBlur={commitManual} />
      </label>
      <p className="note">{t("manualNote")}</p>
    </section>
  );
}
