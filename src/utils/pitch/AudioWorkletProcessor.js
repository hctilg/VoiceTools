import { YINDetector } from './YINDetector.js';

class PitchWorkletProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const config = options.processorOptions ?? {};
    this.frameSize = config.frameSize ?? 2048;
    this.hopSize = config.hopSize ?? 768; // 62.5 detections/s at 48 kHz.
    this.ring = new Float32Array(this.frameSize);
    this.frame = new Float32Array(this.frameSize);
    this.writeIndex = 0;
    this.available = 0;
    this.samplesSinceAnalysis = 0;
    this.running = true;
    this.detector = new YINDetector({ ...config, sampleRate });

    this.port.onmessage = ({ data }) => {
      if (data?.type === 'stop') this.running = false;
      if (data?.type === 'start') this.running = true;
    };
  }

  process(inputs) {
    if (!this.running) return true;
    const input = inputs[0]?.[0];
    if (!input) return true;

    for (let i = 0; i < input.length; i += 1) {
      this.ring[this.writeIndex] = input[i];
      this.writeIndex = (this.writeIndex + 1) % this.frameSize;
      this.available = Math.min(this.available + 1, this.frameSize);
      this.samplesSinceAnalysis += 1;
    }

    if (this.available === this.frameSize && this.samplesSinceAnalysis >= this.hopSize) {
      this.samplesSinceAnalysis %= this.hopSize;
      const firstLength = this.frameSize - this.writeIndex;
      this.frame.set(this.ring.subarray(this.writeIndex), 0);
      this.frame.set(this.ring.subarray(0, this.writeIndex), firstLength);
      const result = this.detector.detect(this.frame);
      this.port.postMessage(result);
    }
    return true;
  }
}

registerProcessor('pitch-worklet-processor', PitchWorkletProcessor);
