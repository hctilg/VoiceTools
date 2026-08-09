export class GraphRenderer {
  constructor(canvas, { minHz = 50, maxHz = 450, historySize = 600 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.minHz = minHz;
    this.maxHz = maxHz;
    this.historySize = historySize;
    this.history = new Float32Array(historySize);
    this.valid = new Uint8Array(historySize);
    this.writeIndex = 0;
    this.count = 0;
    this.running = false;
    this.dpr = 1;
    this.frameRequest = 0;
    this.resize();
  }

  addSample(pitch, voiced = true) {
    this.history[this.writeIndex] = voiced ? pitch : 0;
    this.valid[this.writeIndex] = voiced ? 1 : 0;
    this.writeIndex = (this.writeIndex + 1) % this.historySize;
    this.count = Math.min(this.count + 1, this.historySize);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
    this.draw();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.draw();
      this.frameRequest = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frameRequest);
  }

  draw() {
    const ctx = this.ctx;
    const width = this.width;
    const height = this.height;
    if (!width || !height) return;
    const left = 58;
    const right = 16;
    const top = 16;
    const bottom = 28;
    const graphW = width - left - right;
    const graphH = height - top - bottom;
    const y = (hz) => top + ((this.maxHz - hz) / (this.maxHz - this.minHz)) * graphH;

    ctx.fillStyle = '#f5f6f8';
    ctx.fillRect(0, 0, width, height);
    this.#zone(ctx, left, graphW, y, 50, 165, '#d9effb', 'Male');
    this.#zone(ctx, left, graphW, y, 165, 180, '#e4e6ea', 'Androgynous');
    this.#zone(ctx, left, graphW, y, 180, 300, '#f9dce8', 'Female');
    this.#zone(ctx, left, graphW, y, 300, 450, '#f0f1f3', '');

    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let hz = 50; hz <= 450; hz += 50) {
      const py = y(hz);
      ctx.strokeStyle = '#b9bec7';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, py + 0.5);
      ctx.lineTo(width - right, py + 0.5);
      ctx.stroke();
      ctx.fillStyle = '#505762';
      ctx.fillText(`${hz} Hz`, left - 8, py);
    }

    if (this.count < 2) return;
    const step = graphW / Math.max(1, this.historySize - 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, graphW, graphH);
    ctx.clip();

    ctx.strokeStyle = '#e03131';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    let drawing = false;
    for (let i = 0; i < this.count; i += 1) {
      const index = (this.writeIndex - this.count + i + this.historySize) % this.historySize;
      const pitch = this.history[index];
      const px = left + (this.historySize - this.count + i) * step;
      if (!this.valid[index] || pitch < this.minHz || pitch > this.maxHz) {
        drawing = false;
        continue;
      }
      const py = y(pitch);
      if (!drawing) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      drawing = true;
    }
    ctx.stroke();

    ctx.fillStyle = '#2878d0';
    for (let i = 0; i < this.count; i += 3) {
      const index = (this.writeIndex - this.count + i + this.historySize) % this.historySize;
      const pitch = this.history[index];
      if (!this.valid[index] || pitch < this.minHz || pitch > this.maxHz) continue;
      const px = left + (this.historySize - this.count + i) * step;
      ctx.beginPath();
      ctx.arc(px, y(pitch), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #zone(ctx, left, width, mapY, low, high, color, label) {
    const top = mapY(high);
    const bottom = mapY(low);
    ctx.fillStyle = color;
    ctx.fillRect(left, top, width, bottom - top);
    if (label) {
      ctx.fillStyle = 'rgba(45, 49, 57, 0.64)';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, left + 12, (top + bottom) * 0.5);
    }
  }
}
