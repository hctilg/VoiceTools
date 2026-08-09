export class HarmonicProfile {
  constructor(analyser, canvasElement, options = {}) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    
    this.harmonicCount = options.harmonicCount || 10;
    this.maxFrequency = options.maxFrequency || 4000;
    
    this.analyser = analyser;
    this.audioContext = analyser.context;
    
    this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    this.profile = null;
    this.animationId = null;
    
    this.setSize();
    window.addEventListener('resize', () => this.setSize());
    this.smoothMagnitudes = new Array(this.harmonicCount).fill(0);
  }
  
  setSize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight - 70;
  }

  getHarmonicProfile(frequencyData, sampleRate) {
    const nyquist = sampleRate / 2;
    const binCount = frequencyData.length;
    
    const data = Array.from(frequencyData);
    
    let fundamental = null;
    let maxMagnitude = -Infinity;
    const searchRange = Math.floor(binCount / 10);
    
    for (let i = 1; i < searchRange; i++) {
      if (data[i] > maxMagnitude) {
        maxMagnitude = data[i];
        fundamental = (i / binCount) * nyquist;
      }
    }
    
    if (!fundamental || maxMagnitude < 5) {
    //   console.warn('No strong fundamental found. Max magnitude:', maxMagnitude);
      return null;
    }
    
    // console.log('Fundamental:', fundamental, 'Hz, Magnitude:', maxMagnitude);
    
    const harmonics = [];
    
    for (let n = 1; n <= this.harmonicCount; n++) {
      const expectedFreq = fundamental * n;
      const expectedBin = Math.round((expectedFreq / nyquist) * binCount);
      
      const searchRange = Math.max(2, Math.round(expectedBin * 0.1));
      
      let peakMagnitude = 0;
      let peakBin = expectedBin;
      
      const startBin = Math.max(0, expectedBin - searchRange);
      const endBin = Math.min(binCount - 1, expectedBin + searchRange);
      
      for (let bin = startBin; bin <= endBin; bin++) {
        if (data[bin] > peakMagnitude) {
          peakMagnitude = data[bin];
          peakBin = bin;
        }
      }
      
      const actualFreq = (peakBin / binCount) * nyquist;
      
      harmonics.push({
        n,
        expectedFreq,
        actualFreq,
        magnitude: peakMagnitude,
        magnitudeLinear: peakMagnitude / 255,
      });
    }
    
    return { fundamental, harmonics };
  }
  
  getColor(index, total) {
    const hue = (index / total) * 360;
    return `hsl(${hue}, 100%, 50%)`;
  }
  
  drawPolarProfile() {
    const ctx = this.ctx;

    const width = this.canvas.width;
    const height = this.canvas.height;

    const centerX = width / 2;
    const centerY = height / 2;

    const maxRadius = Math.min(width, height) * 0.35;


    const bg = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, maxRadius * 1.8);

    bg.addColorStop(0, "#111827");
    bg.addColorStop(1, "#05070B");

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (!this.profile) return;

    const harmonics = this.profile.harmonics;

    const maxMagnitude = Math.max(
      ...harmonics.map(h => h.magnitude),
      1
    );

    // grid

    ctx.strokeStyle = "rgba(255,255,255,.06)";
    ctx.lineWidth = 1;

    for (let i = 1; i <= 8; i++) {
      const r = maxRadius * i / 8;

      ctx.beginPath();
      ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < harmonics.length; i++) {
      const angle = i / harmonics.length * Math.PI * 2 - Math.PI / 2;

      ctx.beginPath();

      ctx.moveTo(centerX, centerY);

      ctx.lineTo(
        centerX + Math.cos(angle) * maxRadius,
        centerY + Math.sin(angle) * maxRadius
      );

      ctx.stroke();
    }

    // polygon

    const gradient = ctx.createLinearGradient(0, centerY - maxRadius, 0, centerY + maxRadius);

    gradient.addColorStop(0, "#67E8F9");
    gradient.addColorStop(.5, "#3B82F6");
    gradient.addColorStop(1, "#8B5CF6");

    ctx.beginPath();

    harmonics.forEach((h, i) => {
      const target = h.magnitude / maxMagnitude;

      this.smoothMagnitudes[i] += (target - this.smoothMagnitudes[i]) * 0.15;

      const radius = this.smoothMagnitudes[i] * maxRadius;
      const angle = i / harmonics.length * Math.PI * 2 - Math.PI / 2;

      const x = centerX + Math.cos(angle) * radius;
      const y =centerY + Math.sin(angle) * radius;

      if (i == 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });

    ctx.closePath();

    // fill

    ctx.fillStyle = "rgba(80,180,255,.15)";
    ctx.fill();

    // glow Layer

    ctx.shadowColor = "#5EEAD4";
    ctx.shadowBlur = 40;

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.shadowBlur = 15;
    ctx.stroke();

    ctx.shadowBlur = 0;

    // points

    harmonics.forEach((h, i) => {
        const angle =
            i / harmonics.length * Math.PI * 2 - Math.PI / 2;

        const radius =
            this.smoothMagnitudes[i] * maxRadius;

        const x =
            centerX + Math.cos(angle) * radius;

        const y =
            centerY + Math.sin(angle) * radius;

        ctx.beginPath();

        ctx.fillStyle = "#FFFFFF";

        ctx.shadowColor = "#67E8F9";
        ctx.shadowBlur = 15;

        ctx.arc(x, y, 7, 0, Math.PI * 2);

        ctx.fill();

        ctx.shadowBlur = 0;

        //---------------- Labels

        const labelRadius = maxRadius + 28;

        const lx = centerX + Math.cos(angle) * labelRadius;

        const ly = centerY + Math.sin(angle) * labelRadius;

        ctx.fillStyle = "#CBD5E1";

        ctx.font = "600 13px Inter";

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.fillText(`H${h.n}`, lx, ly );
    });

    //-----------------------------------
    // Center
    //-----------------------------------

    ctx.beginPath();

    ctx.fillStyle = "#67E8F9";

    ctx.shadowColor = "#67E8F9";
    ctx.shadowBlur = 25;

    ctx.arc(centerX, centerY, 8, 0, Math.PI * 2);

    ctx.fill();

    ctx.shadowBlur = 0;

    //-----------------------------------
    // HUD
    //-----------------------------------

    const panelX = 20;
    const panelY = 20;
    const panelW = 180;
    const panelH = 75;
    const radius = 12;

    ctx.beginPath();
    ctx.roundRect(panelX, panelY, panelW, panelH, radius);
    ctx.fillStyle = "rgba(20,20,30,.55)";
    ctx.fill();

    ctx.fillStyle = "#E5E7EB";

    ctx.font = "13px JetBrains Mono";

    ctx.fillText(
        `Fundamental: `,
        panelX + (panelW / 3) + 5,
        panelY + 25
    );

    ctx.fillStyle = "#67E8F9";

    ctx.fillText(
        `${this.profile.fundamental.toFixed(1)} Hz`,
        panelX + panelW - 50,
        panelY + 25
    );

    ctx.fillStyle = "#A5B4FC";

    ctx.fillText(
        `Harmonics : ${harmonics.length}`,
        panelX + (panelW / 2),
        panelY + 50
    );
  }
  
  start() {
    const animate = () => {
      this.analyser.getByteFrequencyData(this.frequencyData);
      this.profile = this.getHarmonicProfile(
        this.frequencyData,
        this.audioContext.sampleRate
      );
      this.drawPolarProfile();
      this.animationId = requestAnimationFrame(animate);
    };
    animate();
  }
  
  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }
  
  destroy() {
    this.stop();
  }
}