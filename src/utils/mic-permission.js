window.AudioContext = window.AudioContext || window.webkitAudioContext;
navigator.getUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia;
window.URL = window.URL || window.webkitURL;
navigator.getUserMedia = navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia || navigator.msGetUserMedia;

export class MicrophonePermission {
  constructor(_approve, _reject) {
    this.approve_handler = _approve;
    this.reject_handler = _reject;
    this.audioContext = new AudioContext({ latencyHint: "interactive" });

    if (this.audioContext.state === "suspended") this.resume();

    navigator.permissions.query({ name: "microphone" }).then(permission => {
      permission.onchange = () => {
        if (permission.state === "granted") {
          console.log("Permission granted.");
          this.approve_handler();
        } else {
          this.reject_handler();
        }

        if (permission.state === "prompt") {
          console.log("Permission reset.");
        }

        if (permission.state === "denied") {
          console.log("User revoked microphone permission.");
        }
      };
    })    
  }

  async resume () {
    await this.audioContext.resume();
  }

  async request() {
    this.resume();

    if (!navigator.mediaDevices?.getUserMedia) return { success: false, reason: "unsupported" };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        }
      });
      return { success: true, stream, audioContext:this.audioContext };
    } catch (err) {
      switch (err.name) {
        case "NotAllowedError":
        case "PermissionDeniedError":
          return { success: false, reason: "denied" };

        case "NotFoundError":
          return { success: false, reason: "no_microphone" };

        case "NotReadableError":
          return { success: false, reason: "microphone_busy" };

        case "AbortError":
          return { success: false, reason: "aborted" };

        default:
          return { success: false, reason: err.name };
      }
    }

    // stream.getTracks().forEach(track => track.stop());
  }

  async devices() {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(d => d.kind === "audioinput");
  }
}