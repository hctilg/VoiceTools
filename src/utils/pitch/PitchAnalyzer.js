import { GraphRenderer } from './GraphRenderer.js';
import { RingSmoother } from './utils.js';

export class PitchAnalyzer {
  constructor(mediaStream, canvas, options = {}) {
    if (!(mediaStream instanceof MediaStream)) throw new TypeError('mediaStream must be a MediaStream');
    if (!(canvas instanceof HTMLCanvasElement)) throw new TypeError('canvas must be a canvas element');

    this.mediaStream = mediaStream;
    this.canvas = canvas;
    this.options = {
      minFrequency: 80,
      maxFrequency: 350,
      historySize: 600,
      smoothingFactor: 0.28,
      threshold: 0.12,
      sampleRate: 48000,
      frameSize: 2048,
      hopSize: 768,
      silenceThreshold: 0.008,
      minConfidence: 0.72,
      ...options,
    };

    this.pitch = 0;
    this.confidence = 0;
    this.probability = 0;
    this.isVoiced = false;
    this.state = 'silence';
    this.history = new Float32Array(this.options.historySize);
    this.historyIndex = 0;
    this.historyCount = 0;
    this.onPitch = null;
    this.onSilence = null;
    this.onVoiceStart = null;
    this.onVoiceEnd = null;

    this.renderer = new GraphRenderer(canvas, { historySize: this.options.historySize });
    this.smoother = new RingSmoother({ alpha: this.options.smoothingFactor });
    this.running = false;
    this.destroyed = false;
    this.lastVoiceAt = 0;
    this.voiceHangoverMs = 180;
  }

  async start() {
    if (this.destroyed) throw new Error('PitchAnalyzer has been destroyed');
    if (this.running) return;

    this.audioContext ??= new AudioContext({ sampleRate: this.options.sampleRate, latencyHint: 'interactive' });
    await this.audioContext.audioWorklet.addModule(new URL('./AudioWorkletProcessor.js', import.meta.url));
    this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.worklet = new AudioWorkletNode(this.audioContext, 'pitch-worklet-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: this.options,
    });

    // A muted gain keeps the worklet connected and processing without echoing the microphone.
    this.mute = this.audioContext.createGain();
    this.mute.gain.value = 0;
    this.source.connect(this.worklet).connect(this.mute).connect(this.audioContext.destination);
    this.worklet.port.onmessage = ({ data }) => this.#handleResult(data);
    await this.audioContext.resume();
    this.running = true;
    this.worklet.port.postMessage({ type: 'start' });
    this.renderer.start();
  }

  async stop() {
    if (!this.running) return;
    this.running = false;
    this.renderer.stop();
    this.worklet?.port.postMessage({ type: 'stop' });
    this.source?.disconnect();
    this.worklet?.disconnect();
    this.mute?.disconnect();
    this.source = null;
    this.worklet = null;
    this.mute = null;
    this.#setUnvoiced('silence');
    if (this.audioContext?.state === 'running') await this.audioContext.suspend();
  }

  async destroy() {
    if (this.destroyed) return;
    await this.stop();
    this.destroyed = true;
    this.renderer.stop();
    if (this.audioContext && this.audioContext.state !== 'closed') await this.audioContext.close();
    this.audioContext = null;
  }

  resize() {
    this.renderer.resize();
  }

  #handleResult(result) {
    if (!this.running) return;
    this.confidence = result.confidence;
    this.probability = result.probability;
    const now = performance.now();

    if (result.state === 'voice' && result.pitch > 0) {
      const smoothed = this.smoother.push(result.pitch);
      // Reject sudden non-octave jumps that survive YIN's periodicity test.
      if (this.pitch > 0) {
        const semitones = Math.abs(12 * Math.log2(smoothed / this.pitch));
        if (semitones > 8 && result.confidence < 0.90) return;
      }

      const wasVoiced = this.isVoiced;
      this.pitch = smoothed;
      this.isVoiced = true;
      this.state = 'voice';
      this.lastVoiceAt = now;
      this.#appendHistory(smoothed);
      this.renderer.addSample(smoothed, true);
      if (!wasVoiced) this.onVoiceStart?.();
      this.onPitch?.(smoothed, result);
      return;
    }

    if (this.isVoiced && now - this.lastVoiceAt < this.voiceHangoverMs) {
      this.renderer.addSample(0, false);
      return;
    }
    this.#setUnvoiced(result.state);
    this.renderer.addSample(0, false);
  }

  #setUnvoiced(state) {
    const wasVoiced = this.isVoiced;
    this.pitch = 0;
    this.isVoiced = false;
    this.state = state === 'noise' ? 'noise' : 'silence';
    if (wasVoiced) this.onVoiceEnd?.();
    if (this.state === 'silence') this.onSilence?.();
  }

  #appendHistory(value) {
    this.history[this.historyIndex] = value;
    this.historyIndex = (this.historyIndex + 1) % this.history.length;
    this.historyCount = Math.min(this.historyCount + 1, this.history.length);
  }
}
