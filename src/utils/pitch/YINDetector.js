/**
 * Allocation-free YIN fundamental-frequency detector.
 * Implements the difference function, CMNDF, absolute threshold,
 * parabolic interpolation, confidence/probability and octave checks.
 */
export class YINDetector {
  constructor({
    sampleRate = 48000,
    frameSize = 2048,
    minFrequency = 80,
    maxFrequency = 350,
    threshold = 0.12,
    silenceThreshold = 0.008,
    minConfidence = 0.72,
  } = {}) {
    this.sampleRate = sampleRate;
    this.frameSize = frameSize;
    this.minFrequency = minFrequency;
    this.maxFrequency = maxFrequency;
    this.threshold = threshold;
    this.silenceThreshold = silenceThreshold;
    this.minConfidence = minConfidence;

    this.minTau = Math.max(2, Math.floor(sampleRate / maxFrequency));
    this.maxTau = Math.min(Math.floor(sampleRate / minFrequency), frameSize >> 1);
    this.difference = new Float64Array(this.maxTau + 2);
    this.cmndf = new Float64Array(this.maxTau + 2);
    this.previousPitch = 0;
  }

  configure(options = {}) {
    Object.assign(this, options);
  }

  detect(buffer) {
    let sum = 0;
    let mean = 0;
    const n = buffer.length;
    for (let i = 0; i < n; i += 1) mean += buffer[i];
    mean /= n;
    for (let i = 0; i < n; i += 1) {
      const x = buffer[i] - mean;
      sum += x * x;
    }
    const rms = Math.sqrt(sum / n);
    if (rms < this.silenceThreshold) {
      return this.#result(0, 0, 0, rms, 'silence');
    }

    // 1) Difference function d(tau) from the original YIN paper.
    this.difference.fill(0, 0, this.maxTau + 1);
    for (let tau = 1; tau <= this.maxTau; tau += 1) {
      let value = 0;
      const limit = n - tau;
      for (let i = 0; i < limit; i += 1) {
        const delta = buffer[i] - buffer[i + tau];
        value += delta * delta;
      }
      this.difference[tau] = value;
    }

    // 2) Cumulative mean normalized difference function d'(tau).
    this.cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= this.maxTau; tau += 1) {
      runningSum += this.difference[tau];
      this.cmndf[tau] = runningSum > 0
        ? (this.difference[tau] * tau) / runningSum
        : 1;
    }

    // 3) Absolute threshold: first dip below threshold, then descend to local minimum.
    let tau = -1;
    for (let t = this.minTau; t <= this.maxTau; t += 1) {
      if (this.cmndf[t] < this.threshold) {
        while (t + 1 <= this.maxTau && this.cmndf[t + 1] < this.cmndf[t]) t += 1;
        tau = t;
        break;
      }
    }

    // If no threshold crossing exists, accept only a strong global minimum.
    if (tau < 0) {
      let best = this.minTau;
      for (let t = this.minTau + 1; t <= this.maxTau; t += 1) {
        if (this.cmndf[t] < this.cmndf[best]) best = t;
      }
      if (this.cmndf[best] > 0.28) return this.#result(0, 0, 0, rms, 'noise');
      tau = best;
    }

    tau = this.#rejectHarmonicsAndOctaves(tau);
    const betterTau = this.#parabolicInterpolation(tau);
    let pitch = this.sampleRate / betterTau;
    const probability = Math.max(0, Math.min(1, 1 - this.cmndf[tau]));

    // Spectral-periodicity confidence, weighted by signal level.
    const levelConfidence = Math.min(1, (rms - this.silenceThreshold) / 0.06);
    const confidence = Math.max(0, Math.min(1, probability * (0.75 + 0.25 * levelConfidence)));

    if (pitch < this.minFrequency || pitch > this.maxFrequency || confidence < this.minConfidence) {
      return this.#result(0, confidence, probability, rms, 'noise');
    }

    // Temporal octave guard: prefer a plausible candidate close to the previous track.
    if (this.previousPitch > 0) {
      const ratio = pitch / this.previousPitch;
      if (ratio > 1.82 && ratio < 2.18) pitch *= 0.5;
      else if (ratio > 0.46 && ratio < 0.55 && pitch * 2 <= this.maxFrequency) pitch *= 2;
    }
    this.previousPitch = pitch;
    return this.#result(pitch, confidence, probability, rms, 'voice');
  }

  #rejectHarmonicsAndOctaves(tau) {
    let selected = tau;
    let selectedScore = this.cmndf[tau];

    // A submultiple of tau corresponds to a higher-octave candidate. Keep it only
    // when its CMNDF valley is significantly better than the current fundamental.
    for (const divisor of [2, 3]) {
      const candidate = Math.round(tau / divisor);
      if (candidate >= this.minTau) {
        const score = this.cmndf[candidate];
        if (score < selectedScore * 0.72) {
          selected = candidate;
          selectedScore = score;
        }
      }
    }

    // A multiple of tau corresponds to a lower fundamental. Human voices often
    // contain a dominant second harmonic, so accept the lower candidate when its
    // valley is almost as periodic as the selected one.
    for (const multiplier of [2, 3]) {
      const candidate = tau * multiplier;
      if (candidate <= this.maxTau) {
        const score = this.cmndf[candidate];
        if (score <= selectedScore * 1.08 && score < 0.22) {
          selected = candidate;
          selectedScore = score;
        }
      }
    }
    return selected;
  }

  #parabolicInterpolation(tau) {
    if (tau <= 1 || tau >= this.maxTau) return tau;
    const left = this.cmndf[tau - 1];
    const center = this.cmndf[tau];
    const right = this.cmndf[tau + 1];
    const denominator = left - 2 * center + right;
    if (Math.abs(denominator) < 1e-12) return tau;
    const correction = 0.5 * (left - right) / denominator;
    return tau + Math.max(-1, Math.min(1, correction));
  }

  #result(pitch, confidence, probability, rms, state) {
    return { pitch, confidence, probability, rms, state };
  }
}
