import Essentia from "essentia.js/dist/essentia.js-core.es.js";
import { EssentiaWASM } from "essentia.js/dist/essentia-wasm.es.js";
import { createEssentiaBackend } from "./essentia-engine/essentia-backend";
import { AudioPipeline } from "./pipeline";

// First message: sample rate and the port through which the worklet sends its blocks.
self.onmessage = (e: MessageEvent<{ sampleRate: number; port: MessagePort }>) => {
  const { sampleRate, port } = e.data;
  try {
    const pipeline = new AudioPipeline(createEssentiaBackend(Essentia, EssentiaWASM, sampleRate), sampleRate);
    port.onmessage = (m: MessageEvent<{ block: Float32Array; endTime: number }>) =>
      self.postMessage({ events: pipeline.push(m.data.block, m.data.endTime) });
    self.postMessage({ ready: true });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
