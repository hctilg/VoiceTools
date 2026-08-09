export class AudioDbChart {
  constructor(canvas, { min = 0, max = 110, history = 300 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.min = min;
    this.max = max;
    this.history = history;

    this.dbfs = [];
    this.dbspl = [];

    this.canvas.width = innerWidth;
    this.canvas.height = innerHeight - 70;

    requestAnimationFrame(() => this.render());
  }

  push(dbfs, dbspl) {
    this.dbfs.push(dbfs);
    this.dbspl.push(dbspl);

    if (this.dbfs.length > this.history) this.dbfs.shift();
    if (this.dbspl.length > this.history) this.dbspl.shift();
  }

  y(value) {
    const h = this.canvas.height;
    return h - ((value - this.min) / (this.max - this.min)) * h;
  }

  drawGrid() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.strokeStyle = "#d0d0d0";
    ctx.lineWidth = 1;
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "#555";

    for (let db = this.min; db <= this.max; db += 10) {
      const y = this.y(db);

      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();

      ctx.fillText(`${db} dB`, 5, y - 3);
    }
  }

  drawSeries(data, color) {    
    if (data.length < 2) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const step = w / (this.history - 1);

    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;

    data.forEach((v, i) => {
      const x = i * step;
      const y = this.y(v);

      if (i === 0)
        ctx.moveTo(x, y);
      else
        ctx.lineTo(x, y);
    });

    ctx.stroke();
  }

  render() {
    const ctx = this.ctx;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawGrid();    

    // dBSPL
    this.drawSeries(this.dbspl, "#ff3030");

    // dBFS
    this.drawSeries(this.dbfs, "#2196f3");

    requestAnimationFrame(() => this.render());
  }
}