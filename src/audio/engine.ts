import type { AudioEvent } from "./pipeline";

const DEVICE_KEY = "smash.micDeviceId";
export const getMicDevice = () => { try { return localStorage.getItem(DEVICE_KEY) ?? ""; } catch { return ""; } };
export const setMicDevice = (id: string) => { try { localStorage.setItem(DEVICE_KEY, id); } catch { /* storage blocked */ } };

/** Guess from the device name, which the system may give in Spanish ("manos libres"). */
export const looksLikeBluetooth = (label: string) => /bluetooth|airpods|buds|hands-?free|headset \(|manos libres/i.test(label);

/** Owns the microphone, the audio clock and the analysis worker. One instance per session: after stop() create a new one. */
export class AudioEngine {
  readonly ctx = new AudioContext({ latencyHint: "interactive" });
  private stream?: MediaStream;
  private worker?: Worker;
  private listeners = new Set<(e: AudioEvent) => void>();
  micLabel = "";

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No microphone access", "NotSupportedError");
    const deviceId = getMicDevice();
    // The browser's voice filters distort the guitar and hide the attacks.
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: deviceId ? { ...audio, deviceId: { exact: deviceId } } : audio });
    } catch (error) {
      // The saved microphone may be unplugged: fall back to the default one.
      if (!deviceId || !(error instanceof DOMException) || !["OverconstrainedError", "NotFoundError"].includes(error.name)) throw error;
      this.stream = await navigator.mediaDevices.getUserMedia({ audio });
    }
    // stop() may be called while any of these steps is pending, so check after each wait.
    if (this.ctx.state === "closed") return this.releaseStream();
    this.micLabel = this.stream.getAudioTracks()[0]?.label ?? "";
    await this.ctx.resume();
    await this.ctx.audioWorklet.addModule("/worklets/capture.js");
    if ((this.ctx.state as string) === "closed") return this.releaseStream();

    // Direct line from the worklet to the worker, so the samples skip the main thread.
    const channel = new MessageChannel();
    this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    await new Promise<void>((resolve, reject) => {
      this.worker!.onerror = (e) => reject(new Error(e.message || "Could not load the audio analyser"));
      this.worker!.onmessage = (e: MessageEvent<{ ready?: true; error?: string; events?: AudioEvent[] }>) => {
        if (e.data.error) reject(new Error(e.data.error));
        else if (e.data.ready) resolve();
        else e.data.events?.forEach((event) => this.listeners.forEach((l) => l(event)));
      };
      this.worker!.postMessage({ sampleRate: this.ctx.sampleRate, port: channel.port2 }, [channel.port2]);
    });
    if ((this.ctx.state as string) === "closed") return;
    const node = new AudioWorkletNode(this.ctx, "capture", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
    node.port.postMessage({ port: channel.port1 }, [channel.port1]);
    this.ctx.createMediaStreamSource(this.stream).connect(node);
  }

  on(listener: (e: AudioEvent) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** Metronome click scheduled on the audio clock. */
  click(time: number, accent = false): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = accent ? 2200 : 1700;
    gain.gain.setValueAtTime(0.6, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  get outputLatencyMs() { return (this.ctx.outputLatency || this.ctx.baseLatency || 0) * 1000; }

  private releaseStream() { this.stream?.getTracks().forEach((t) => t.stop()); }

  stop(): void {
    this.listeners.clear();
    this.releaseStream();
    this.worker?.terminate();
    if (this.ctx.state !== "closed") void this.ctx.close();
  }
}

export type AudioErrorCode = "blocked" | "notFound" | "inUse" | "insecure" | "unknown";

/** Turns a start() failure into a code that the interface translates. */
export function audioErrorCode(error: unknown): AudioErrorCode {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "blocked";
  if (name === "NotFoundError") return "notFound";
  if (name === "NotReadableError") return "inUse";
  if (name === "NotSupportedError") return "insecure";
  return "unknown";
}
