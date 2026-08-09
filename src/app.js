import { SettingsProvider } from "./utils/settings.js";
import { ThemeProvider } from "./utils/theme.js";
import { MicrophonePermission } from "./utils/mic-permission.js";
import { PitchAnalyzer } from './/utils/pitch/PitchAnalyzer.js';
import { frequencyToNote } from './utils/pitch/utils.js';
import { SpectrumAnalyzer } from "./utils/spectrum.js";
import { HarmonicProfile } from "./utils/harmonic-profile.js";
import { AudioDbChart } from "./utils/volume.js";

// Register Service Worker
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./service-worker.js");

const resize_habdler = () => {
  document.documentElement.style.setProperty('--width', `${window.innerWidth}px`);
  document.documentElement.style.setProperty('--height', `${window.innerHeight}px`);
}

document.body.onresize = ev => resize_habdler();
resize_habdler();

const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const toRGBString = rgb => 'rgba(' + rgb.map(x => { return x >> 0; }).toString() + ')';

String.prototype.title = function () {
  if (!this) return this;
  return this
    .split(" ")
    .map(word => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(" ");
}

const install_btn = document.getElementById("install-btn");
let deferredPrompt;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();

  deferredPrompt = e;
  install_btn.hidden = false;
});

install_btn.addEventListener("click", async () => {
  deferredPrompt.prompt();

  const result = await deferredPrompt.userChoice;

  if (result.outcome === "accepted") {
    console.log("Installed");
  }

  deferredPrompt = null;
  install_btn.hidden = true;
});


const theme_res = document.getElementById("theme_res");
const switch_theme = document.getElementById("switch-theme");

const theme_handler = obj => {
  switch_theme.setAttribute("theme", obj.getTheme());
  document.body.setAttribute("theme", (obj.isDark() ? "dark" : "light"));
  theme_res.innerText = obj.getTheme().title() + " Theme";
};

const theme = new ThemeProvider(theme_handler, theme_handler);

switch_theme.onclick = ev => {
  switch (theme.getTheme()) {
    case 'system':
      theme.toggleTheme();
      break;
    case (theme.getSystemTheme() == "light" ? "dark" : "light"):
      theme.toggleTheme();
      break;
    case (theme.getSystemTheme() == "dark" ? "dark" : "light"):
      theme.setSystemTheme();
      break;
  }
};

const nav_btns = document.querySelectorAll("#navbar button");
nav_btns.forEach(btn => btn.onclick = ev => {
  document.title = "Voice Tools | " + btn.id.substring(4).title();
  document.querySelectorAll("#pages .page.active").forEach(elm => elm.classList.remove("active"));
  document.getElementById(btn.id.replace("btn", "page")).classList.add("active");
  nav_btns.forEach(btn => btn.removeAttribute("style"));
  btn.style.display = "none";
});

const settings = new SettingsProvider();

const micperpage = document.getElementById("mic-suspended");

const pitchbtn = document.getElementById("btn-pitch");
const pitch_canvas = document.querySelector('#pitch-graph');
const pitchElement = document.querySelector('#pitch');
const noteElement = document.querySelector('#note');
const centsElement = document.querySelector('#cents');
const confidenceElement = document.querySelector('#confidence');
const stateElement = document.querySelector('#state');
const startpitchbtn = document.getElementById("start-pitch");

const spectrumbtn = document.getElementById("btn-spectrum");
const spectrum_canvas = document.getElementById('spectrum');
const startspectrumbtn = document.getElementById("start-spectrum");

const spectrogrambtn = document.getElementById("btn-spectrogram");
const spectrogram_canvas = document.getElementById('spectrogram');
const startspectrogrambtn = document.getElementById("start-spectrogram");

const harmonicsbtn = document.getElementById("btn-harmonics");
const harmonics_canvas = document.getElementById('harmonics');
const startharmonicsbtn = document.getElementById("start-harmonics");

const volumebtn = document.getElementById("btn-volume");
const volume_canvas = document.getElementById('volume-chart');
const startvolumebtn = document.getElementById("start-volume");

const setState = state => {
  const labels = { voice: 'Voice', silence: 'Silence', noise: 'Noise' };
  stateElement.textContent = labels[state] ?? state;
  stateElement.dataset.state = state;
}

let is_duplicate = false;

const success = result => {
  if (result.success) {
    let stream = result.stream;
    const audioContext = result.audioContext;
    micperpage.classList.add("hide");

    var source = audioContext.createMediaStreamSource(stream);
    let analyser = audioContext.createAnalyser();

    var fftSize = ["options"].fftSize || (32 * 64); // min: 32, default: 32 * 64, max: 32 * 1024
    var smoothingTimeConstant = ["options"].smoothingTimeConstant || 0.0; // 0.0 to 1.0
    var referenceLevel = 1.0; // RMS soruce

    analyser.maxDecibels = 0;
    analyser.minDecibels = -120;
    analyser.smoothingTimeConstant = smoothingTimeConstant;
    analyser.fftSize = fftSize;

    const gain = audioContext.createGain();
    gain.gain.value = 0;

    source.connect(analyser);

    analyser.connect(gain);
    gain.connect(audioContext.destination);

    const updateMicSettings = async (settings = {}) => {
      console.log("before:", getMicSettings().config);
      const track = stream.getAudioTracks()[0];
      const res = await track.applyConstraints({advanced: [settings]});
      console.log("after:", getMicSettings().config);
      return res;
    };

    const getMicSettings = () => {
      const track = stream.getAudioTracks()[0];
      const track_config = track.getSettings();      
      const track_details = {
        readyState: track.readyState,
        ctxState: audioContext.state,
        muted: track.muted,
        enabled: track.enabled,
        config: {
          deviceId: track_config.deviceId,
          groupId: track_config.groupId,
          latency: track_config.latency,
          sampleRate: track_config.sampleRate,
          sampleSize: track_config.sampleSize,
          autoGainControl: track_config.autoGainControl,
          channelCount: track_config.channelCount,
          echoCancellation: track_config.echoCancellation,
          noiseSuppression: track_config.noiseSuppression,
          voiceIsolation: track_config.voiceIsolation
        }
      };
      return track_details;
    };

    const default_settings = getMicSettings();
    const default_config = {
      echoCancellation: default_settings.config.echoCancellation,
      noiseSuppression: default_settings.config.noiseSuppression,
      autoGainControl: default_settings.config.autoGainControl,
      channelCount: default_settings.config.channelCount,
    };
    const isolate_config = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    };

    pitchbtn.addEventListener("click", () => updateMicSettings(isolate_config));
    harmonicsbtn.addEventListener("click", () => updateMicSettings(isolate_config));
    spectrumbtn.addEventListener("click", () => updateMicSettings(default_config));
    spectrogrambtn.addEventListener("click", () => updateMicSettings(default_config));
    volumebtn.addEventListener("click", () => updateMicSettings(default_config));
  
    startpitchbtn.onclick = ev => {
      const pitch_analyzer = new PitchAnalyzer(stream, pitch_canvas, {
        minFrequency: Number(settings.get_config("min-pitch-freq", 0)),
        maxFrequency: Number(settings.get_config("min-pitch-freq", 350)),
        historySize: isMobile ? 300 : 500,
        threshold: 0.12,
      });

      startpitchbtn.disabled = true;
      startpitchbtn.style.display = "none";
  
      window.onresize = e => pitch_analyzer?.resize();
  
      window.addEventListener('pagehide', () => {
        pitch_analyzer?.destroy();
        stream?.getTracks().forEach((track) => track.stop());
      });
  
      pitch_analyzer.onPitch = (pitch) => {
        const { note, cents } = frequencyToNote(pitch);
        pitchElement.textContent = pitch.toFixed(1);
        noteElement.textContent = note;
        centsElement.textContent = `${cents >= 0 ? '+' : ''}${cents} cents`;
        confidenceElement.textContent = `${Math.round(pitch_analyzer.confidence * 100)}%`;
        setState('voice');
      };
  
      pitch_analyzer.onSilence = () => {
        pitchElement.textContent = '—';
        noteElement.textContent = '—';
        centsElement.textContent = '0 cents';
        confidenceElement.textContent = '0%';
        setState('silence');
      };
  
      pitch_analyzer.onVoiceEnd = () => setState(pitch_analyzer.state);
  
      pitch_analyzer.start();
    };

    startspectrumbtn.onclick = async () => {
      const spec = new SpectrumAnalyzer('spectrum', analyser, {
        color: 'rgba(255,255,255,0.9)',
        glowColor: 'rgba(140,210,255,0.55)',
        historySize: !isMobile * 1,
        minFreq: 45,
        maxFreq: 16000,
        minDb: -100,
        maxDv: -20,
      });

      startspectrumbtn.disabled = true;
      startspectrumbtn.style.display = "none";

      const spectrum_render = () => {
        spec.pushFromAnalyser();
        setTimeout(spectrum_render, 100);
      };

      spectrum_render();
    };

    startspectrogrambtn.onclick = async () => {
      const spectrogram = Spectrogram(spectrogram_canvas, {
        canvas: {
          width: window.innerWidth,
          height: window.innerHeight - 70
        },
        audio: { enable: true },
        colors: steps => {
          // const positions = [0, 0.15, 0.30, 0.50, 0.75];
          const positions = [0, 0.07, 0.15, 0.25, 0.325];
          const baseColors = [[0, 0, 255, 1], [0, 255, 255, 1], [0, 255, 0, 1], [255, 255, 0, 1], [255, 0, 0, 1]];
          const scale = new chroma.scale(baseColors, positions).domain([0, steps]);

          let colors = [];
          for (let i = 0; i < steps; ++i) {
            let color = scale(i);
            colors.push(toRGBString(color._rgb || color));
          }

          return colors;
        }
      });

      startspectrogrambtn.disabled = true;
      startspectrogrambtn.style.display = "none";

      spectrogram.connectSource(analyser, audioContext);
      spectrogram.start();
    };

    startharmonicsbtn.onclick = async () => {
      const profiler = new HarmonicProfile(analyser, harmonics_canvas,
        { harmonicCount: Number(settings.get_config("harmonic-count", 12)) }
      );

      startharmonicsbtn.disabled = true;
      startharmonicsbtn.style.display = "none";
      profiler.start();
    };

    const timeDomainData = new Float32Array(analyser.fftSize);

    const getRMS = () => {
      analyser.getFloatTimeDomainData(timeDomainData);

      let min = Infinity;
      let max = -Infinity;
      let sum = 0;
      for (const x of timeDomainData) {
        min = Math.min(min, x);
        max = Math.max(max, x);
        sum += x * x;
      }

      const rms = Math.sqrt(sum / timeDomainData.length);

      return { min, max, num: rms };
    }

    const getDBFS = rms => {
      // if signal is very small
      if (rms <= Number.EPSILON) return -120; // lowest limit

      // DBFS = 20 * log10(RMS / Reference)
      const dbfs = 20 * Math.log10(rms / referenceLevel);

      // highest limit
      return Math.max(dbfs, -120);
    }

    const getPeak = () => {
      analyser.getFloatTimeDomainData(timeDomainData);
      let peak = 0;

      for (const x of timeDomainData) {
        const abs = Math.abs(x);
        if (abs > peak) peak = abs;
      }

      return { peak, dbfs_peak: getDBFS(peak) };
    }

    const dbfsToSpl = dbfs => {
      const coeff = { // dbfs2dbspl-r2r.js
        a: 0.005285395118377605,
        b: 2.1551962799229454,
        c: 162.93887681858493
      };
      return (
        coeff.a * dbfs * dbfs +
        coeff.b * dbfs +
        coeff.c
      );
    }

    startvolumebtn.onclick = () => {
      const vol_chart = new AudioDbChart(volume_canvas, {
        min: isMobile ? 0 : 0, max: 120,
        history: 200
      });

      startvolumebtn.disabled = true;
      startvolumebtn.style.display = "none";

      setInterval(() => {
        analyser.getFloatTimeDomainData(timeDomainData);        

        const rms = getRMS();
        const dbfs = getDBFS(rms.num);
        const peaks = getPeak();
        const dbspl = dbfsToSpl(dbfs);

        const positive_dbspl = (dbspl - 5) < 0 ? rand(1, 5) : dbspl;
        vol_chart.push(dbfs, positive_dbspl);
      }, 100);
    };
  } else {
    micperpage.classList.remove("hide");
    is_duplicate = true;
  }
};

const mic = new MicrophonePermission(() => {
  if (is_duplicate) window.location.reload();
}, () => {
  micperpage.classList.remove("hide");
  is_duplicate = true;
});

const handleResume = () => {
  mic.resume().then(async () => {
    document.getElementById("mic-suspended").classList.add("hide");
    await mic.request().then(success);
    document.removeEventListener("click", handleResume);
  });
};

if (mic.audioContext.state === "suspended") {
  document.getElementById("mic-suspended").classList.remove("hide");
} else await mic.request().then(success);

document.addEventListener("click", handleResume);

const fristnotepage = document.getElementById("frist-note");
const fristnoteaccept = document.getElementById("fristnoteaccept");

if (!window.localStorage.getItem('fristnotepageshow')) {
  fristnotepage.classList.remove("hide");
  fristnoteaccept.onclick = ev => {
    localStorage.setItem('fristnotepageshow', true);
    fristnotepage.classList.add("hide");
  };
}