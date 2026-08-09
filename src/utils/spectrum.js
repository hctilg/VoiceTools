export class SpectrumAnalyzer {
  constructor(canvasId, analyser, options = {}) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.analyser = analyser;
    
    this.width = this.canvas.width = window.innerWidth
    this.height = this.canvas.height = window.innerHeight - 70;

    const sampleRate =
      (analyser && analyser.context && analyser.context.sampleRate) || 48000;

    this.opts = Object.assign(
      {
        minFreq: 20,
        maxFreq: sampleRate / 2,
        minDb: -90,
        maxDb: -18,

        backgroundColor: '#0b0f14',
        gridColor: 'rgba(255,255,255,0.08)',
        gridLabelColor: 'rgba(255,255,255,0.45)',

        lineColor: 'rgba(255,255,255,0.95)',
        glowColor: 'rgba(190,225,255,0.9)',

        ghostColor: 'rgba(110,180,220,0.55)',
        ghostGlowColor: 'rgba(110,180,220,0.35)',

        lineWidth: 2,
        glowBlur: 12,

        historySize: 1,
        historyDecay: 0.55,

        smoothing: 0.2,
        padding: { top: 16, right: 16, bottom: 30, left: 30 },

        freqTicks: [30, 100, 300, 1000, 3000, 10000],
        dbTickStep: 6,

        font: '11px -apple-system, BlinkMacSystemFont, sans-serif',
        
        maxPoints: 512, // downsampling
      },
      options
    );

    this.history = [];
    this._resizeObserver = null;
    
    // Cache برای محاسبات لگاریتمی
    this._freqCache = {
      logMin: Math.log10(this.opts.minFreq),
      logMax: Math.log10(this.opts.maxFreq),
      minFreq: this.opts.minFreq,
      maxFreq: this.opts.maxFreq,
    };

    this._setupCanvas();
    this._drawStaticFrame();
  }

  push(dataDb) {
    if (!dataDb || !dataDb.length) return;

    this.history.push(Float32Array.from(dataDb));
    while (this.history.length > this.opts.historySize + 1) {
      this.history.shift();
    }
    this._render();
  }

  pushFromAnalyser() {
    if (!this.analyser) return;
    const data = new Float32Array(this.analyser.frequencyBinCount);
    this.analyser.getFloatFrequencyData(data);
    this.push(data);
  }

  clear() {
    this.history = [];
    this._drawStaticFrame();
  }

  setOptions(options = {}) {
    Object.assign(this.opts, options);
    
    // بروزرسانی cache اگر minFreq یا maxFreq تغییر کرد
    if (options.minFreq || options.maxFreq) {
      this._freqCache = {
        logMin: Math.log10(this.opts.minFreq),
        logMax: Math.log10(this.opts.maxFreq),
        minFreq: this.opts.minFreq,
        maxFreq: this.opts.maxFreq,
      };
    }
    
    this._render();
  }

  resize() {
    this._setupCanvas();
    this._render();
  }

  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  _setupCanvas() {
    const dpr = 1;//window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    const cssW = rect.width || this.canvas.width || 600;
    const cssH = rect.height || this.canvas.height || 400;

    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';

    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = cssW;
    this.height = cssH;

    if (!this._resizeObserver && 'ResizeObserver' in window) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas);
    }
  }

  _plotArea() {
    const { padding } = this.opts;
    return {
      x: padding.left,
      y: padding.top,
      w: this.width - padding.left - padding.right,
      h: this.height - padding.top - padding.bottom,
    };
  }

  // بهینه‌شده با cache
  _freqToX(freq) {
    const { x, w } = this._plotArea();
    const { logMin, logMax, minFreq } = this._freqCache;
    const t = (Math.log10(Math.max(freq, minFreq)) - logMin) / (logMax - logMin);
    return x + t * w;
  }

  _dbToY(db) {
    const { minDb, maxDb } = this.opts;
    const { y, h } = this._plotArea();
    const t = (db - minDb) / (maxDb - minDb);
    const clamped = Math.min(1, Math.max(0, t));
    return y + h - clamped * h;
  }

  _binFreq(index, binCount) {
    const nyquist =
      (this.analyser && this.analyser.context && this.analyser.context.sampleRate / 2) ||
      this.opts.maxFreq;
    return (index * nyquist) / binCount;
  }

  _drawStaticFrame() {
    this._clear();
    this._drawGrid();
  }

  _clear() {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = this.opts.backgroundColor;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  _drawGrid() {
    const ctx = this.ctx;
    const { x, y, w, h } = this._plotArea();
    const { minDb, maxDb, dbTickStep, freqTicks, gridColor, gridLabelColor, font } = this.opts;

    ctx.save();
    ctx.font = font;
    ctx.strokeStyle = gridColor;
    ctx.fillStyle = gridLabelColor;
    ctx.lineWidth = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    freqTicks.forEach((f) => {
      const px = this._freqToX(f);
      if (px < x || px > x + w) return;
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y + h);
      ctx.stroke();
      const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
      ctx.fillText(label, px, y + h + 6);
    });

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const startDb = Math.ceil(minDb / dbTickStep) * dbTickStep;
    for (let db = startDb; db <= maxDb; db += dbTickStep) {
      const py = this._dbToY(db);
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
      ctx.fillText(`${db}`, x - 8, py);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  _render() {
    this._clear();
    this._drawGrid();

    const frames = this.history;
    const lastIndex = frames.length - 1;

    frames.forEach((frame, i) => {
      const isCurrent = i === lastIndex;
      const stepsBack = lastIndex - i;
      const decay = Math.pow(this.opts.historyDecay, stepsBack);

      const points = this._framePoints(frame);

      if (isCurrent) {
        this._strokeSmoothPath(points, {
          color: this.opts.lineColor,
          glow: this.opts.glowColor,
          glowBlur: this.opts.glowBlur,
          width: this.opts.lineWidth,
          alpha: 1,
        });
      } else {
        this._strokeSmoothPath(points, {
          color: this.opts.ghostColor,
          glow: this.opts.ghostGlowColor,
          glowBlur: this.opts.glowBlur * 0.7,
          width: Math.max(1, this.opts.lineWidth - 0.5),
          alpha: decay,
        });
      }
    });
  }

  _framePoints(frame) {
    const binCount = frame.length;
    const { minFreq, maxFreq } = this.opts;
    const maxPoints = this.opts.maxPoints;
    
    // Determining skip factor based on number of bins
    const skipFactor = Math.max(1, Math.ceil(binCount / maxPoints));
    
    const points = [];
    
    for (let i = 0; i < binCount; i += skipFactor) {
      const freq = this._binFreq(i, binCount);
      
      if (freq < minFreq * 0.5) continue;
      if (freq > maxFreq) break;
      
      points.push([this._freqToX(freq), this._dbToY(frame[i])]);
    }
    
    return points;
  }

  _strokeSmoothPath(points, { color, glow, glowBlur, width, alpha }) {
    if (points.length < 2) return;
    const ctx = this.ctx;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const path = this._buildSmoothPath(points);

    // Soft glow pass
    ctx.strokeStyle = glow;
    ctx.lineWidth = width + 2;
    ctx.shadowColor = glow;
    ctx.shadowBlur = glowBlur;
    ctx.stroke(path);

    // Crisp core pass
    ctx.shadowBlur = glowBlur * 0.4;
    ctx.shadowColor = glow;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);

    ctx.restore();
  }

  _buildSmoothPath(points) {
    const path = new Path2D();
    path.moveTo(points[0][0], points[0][1]);

    const tension = this.opts.smoothing;

    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i === 0 ? 0 : i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

      const cp1x = p1[0] + ((p2[0] - p0[0]) / 6) * tension * 3;
      const cp1y = p1[1] + ((p2[1] - p0[1]) / 6) * tension * 3;
      const cp2x = p2[0] - ((p3[0] - p1[0]) / 6) * tension * 3;
      const cp2y = p2[1] - ((p3[1] - p1[1]) / 6) * tension * 3;

      path.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
    }

    return path;
  }
}
