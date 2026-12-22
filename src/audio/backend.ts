/** What the pipeline needs from an analysis library. Implement it to replace essentia.js. */
export interface AudioBackend {
  /** Magnitude spectrum. zeroPad adds that many zeros to the frame for finer bins. */
  spectrum(frame: Float32Array, zeroPad?: number): Float32Array;
  /** Pitch of a single note, with confidence 0..1. */
  pitch(frame: Float32Array): { hz: number; confidence: number };
}
