/* Groups the input into blocks of 512 samples and sends them, with their timestamp, to the analysis worker. */
const HOP = 512; // must match HOP in src/audio/pipeline.ts

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(HOP);
    this.filled = 0;
    this.out = null;
    this.port.onmessage = (e) => { this.out = e.data.port; };
  }
  process(inputs) {
    const channel = inputs[0][0];
    if (!this.out || !channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.block[this.filled++] = channel[i];
      if (this.filled === HOP) {
        const block = this.block;
        this.out.postMessage({ block, endTime: (currentFrame + i + 1) / sampleRate }, [block.buffer]);
        this.block = new Float32Array(HOP);
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor("capture", CaptureProcessor);
