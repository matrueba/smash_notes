"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AudioEngine, audioErrorCode, type AudioErrorCode } from "@/audio/engine";

/** Ties an AudioEngine to a component: starts it on demand and releases the microphone on unmount. */
export function useAudioEngine() {
  const ref = useRef<AudioEngine | null>(null);
  const [engine, setEngine] = useState<AudioEngine | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<AudioErrorCode | null>(null);

  const stop = useCallback(() => {
    ref.current?.stop();
    ref.current = null;
    setEngine(null);
  }, []);

  const start = useCallback(async () => {
    if (ref.current) return ref.current;
    setStarting(true);
    setError(null);
    const next = new AudioEngine();
    ref.current = next;
    try {
      await next.start();
      // stop() was called while starting: this engine is no longer wanted.
      if (ref.current !== next) return null;
      setEngine(next);
      return next;
    } catch (e) {
      next.stop();
      if (ref.current !== next) return null;
      ref.current = null;
      console.error(e);
      setError(audioErrorCode(e));
      return null;
    } finally {
      // Unless a newer start() is still under way.
      if (!ref.current || ref.current === next) setStarting(false);
    }
  }, []);

  useEffect(() => () => { ref.current?.stop(); ref.current = null; }, []);
  return { engine, starting, error, start, stop };
}
