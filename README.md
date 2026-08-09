# Open Voice Tools

<!-- inspired by [here](https://play.google.com/store/apps/details?id=com.DevExtras.VoiceTools). -->

**Real-time Pitch, Tone, & Volume analyser for voice therapy.**

A voice recorder tool for voice therapy.

- View a graph of your voice pitch/associated gender in a real-time!
- Record & playback without saving files to your device
- Listen to tones of specific pitches for you to mimic
- Phonetically balanced sentences for you to read
- Transgender & non-binary friendly
- Real-time volume analysis

Please note; this app does NOT change the pitch of your voice, it only provides visual feedback specifically tailed for use as part of voice therapy!!!

The voice pitch analysis works best with an external microphone! It will work without an external microphone but please be-aware that results may vary as the voice pitch analysis requires a relatively quiet environment and some phone microphones can pickup a lot of background noise.

This tool is designed to act as a voice recorder/playback/analyser tool but with useful information such as voice pitch, tones, & volume with resonance and phonetics to be added at a later date. It is mostly intended for use as part of voice therapy, and users should be aiming to use the tool for about 5 minutes a day over several months. It does not provide lessons or guidance, it is intended to be used as a tool to assist with voice therapy and not as a replacement for voice therapy.


## Run

```bash
cd VoiceTools/
python3 -m http.server 3125
```

Open [`http://localhost:3125`](http://localhost:3125), and grant microphone permission.

## Pitch Pipeline

Microphone → MediaStream → AudioContext → AudioWorklet → YIN → smoothing → Canvas.

The detector uses a 2048-sample sliding frame and a 768-sample hop. At 48 kHz this produces 62.5 pitch estimates per second. Processing includes RMS silence rejection, YIN difference function, CMNDF, absolute threshold, parabolic interpolation, confidence scoring, harmonic/octave guards, median filtering, moving average, and exponential smoothing.

## Browser notes

Use a modern Chromium, Firefox, or Safari browser.

For production deployment, serve the directory over HTTPS.

AudioWorklet modules require a secure context and cannot reliably run from `file://`.
