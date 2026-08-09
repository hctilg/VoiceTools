export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function median(values, length = values.length) {
  if (length <= 0) return 0;
  const copy = Array.from(values.slice(0, length));
  copy.sort((a, b) => a - b);
  const middle = length >> 1;
  return length & 1 ? copy[middle] : (copy[middle - 1] + copy[middle]) * 0.5;
}

export function frequencyToNote(frequency) {
  if (!Number.isFinite(frequency) || frequency <= 0) {
    return { note: '—', cents: 0, midi: null };
  }

  const midi = 69 + 12 * Math.log2(frequency / 440);
  const nearest = Math.round(midi);
  const cents = Math.round((midi - nearest) * 100);
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const note = `${names[((nearest % 12) + 12) % 12]}${Math.floor(nearest / 12) - 1}`;
  return { note, cents, midi: nearest };
}

export class RingSmoother {
  constructor({ medianSize = 5, averageSize = 4, alpha = 0.28 } = {}) {
    this.medianBuffer = new Float32Array(Math.max(1, medianSize));
    this.averageBuffer = new Float32Array(Math.max(1, averageSize));
    this.alpha = clamp(alpha, 0.01, 1);
    this.reset();
  }

  reset() {
    this.medianIndex = 0;
    this.medianCount = 0;
    this.averageIndex = 0;
    this.averageCount = 0;
    this.averageSum = 0;
    this.exponential = 0;
    this.initialized = false;
    this.scratch = new Float32Array(this.medianBuffer.length);
  }

  push(value) {
    this.medianBuffer[this.medianIndex] = value;
    this.medianIndex = (this.medianIndex + 1) % this.medianBuffer.length;
    this.medianCount = Math.min(this.medianCount + 1, this.medianBuffer.length);

    for (let i = 0; i < this.medianCount; i += 1) this.scratch[i] = this.medianBuffer[i];
    // Tiny fixed-size insertion sort avoids creating garbage every frame.
    for (let i = 1; i < this.medianCount; i += 1) {
      const key = this.scratch[i];
      let j = i - 1;
      while (j >= 0 && this.scratch[j] > key) {
        this.scratch[j + 1] = this.scratch[j];
        j -= 1;
      }
      this.scratch[j + 1] = key;
    }
    const mid = this.medianCount >> 1;
    const medianValue = this.medianCount & 1
      ? this.scratch[mid]
      : (this.scratch[mid - 1] + this.scratch[mid]) * 0.5;

    if (this.averageCount === this.averageBuffer.length) {
      this.averageSum -= this.averageBuffer[this.averageIndex];
    } else {
      this.averageCount += 1;
    }
    this.averageBuffer[this.averageIndex] = medianValue;
    this.averageSum += medianValue;
    this.averageIndex = (this.averageIndex + 1) % this.averageBuffer.length;
    const average = this.averageSum / this.averageCount;

    if (!this.initialized) {
      this.exponential = average;
      this.initialized = true;
    } else {
      this.exponential += this.alpha * (average - this.exponential);
    }
    return this.exponential;
  }
}
