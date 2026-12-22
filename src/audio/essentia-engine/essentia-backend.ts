/* eslint-disable @typescript-eslint/no-explicit-any -- essentia.js ships no usable types */
import type { AudioBackend } from "../backend";

/** AudioBackend on top of essentia.js. The class and the WASM module are injected: the worker and the tests load different builds. */
export function createEssentiaBackend(EssentiaClass: any, wasm: any, sampleRate: number): AudioBackend {
  const es = new EssentiaClass(wasm);
  const withSpectrum = <T>(frame: Float32Array, zeroPad: number, read: (spectrum: any) => T): T => {
    const input = es.arrayToVector(frame);
    const windowed = es.Windowing(input, true, frame.length, "hann", zeroPad, true).frame;
    const spectrum = es.Spectrum(windowed, frame.length + zeroPad).spectrum;
    try {
      return read(spectrum);
    } finally {
      // WASM memory is not garbage collected.
      input.delete(); windowed.delete(); spectrum.delete();
    }
  };
  return {
    spectrum: (frame, zeroPad = 0) => withSpectrum(frame, zeroPad, (s) => Float32Array.from(es.vectorToArray(s) as Float32Array)),
    pitch: (frame) =>
      withSpectrum(frame, 0, (s) => {
        // Search between 60 and 1400 Hz, the range of the guitar.
        const r = es.PitchYinFFT(s, frame.length, true, 1400, 60, sampleRate);
        return { hz: r.pitch as number, confidence: r.pitchConfidence as number };
      }),
  };
}
