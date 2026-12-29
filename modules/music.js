// modules/music.js

export class StreamingMp3Player {
  constructor(url, {
    audioContext = null,
    volume = 0.8,
    fadeTime = 0.15,
    loop = false,
    pauseOnHide = false,
    onTimeUpdate = null,
    onEnded = null,
    onBuffering = null
  } = {}) {
    this.audio = new Audio();
    this.audio.preload = "metadata";
    this.audio.crossOrigin = "anonymous";
    this.audio.loop = loop;
    if (url) this.audio.src = url;

    this.targetVolume = volume;
    this.fadeTime = fadeTime; // Time constant in seconds (~3x for 95% fade)
    this.pauseOnHide = pauseOnHide;
    this.wasPlayingBeforeHide = false;

    this.onTimeUpdate = onTimeUpdate;
    this.onEnded = onEnded;
    this.onBuffering = onBuffering;

    this.audioCtx = audioContext;
    this.ownsAudioCtx = !audioContext;
    this.sourceNode = null;
    this.gainNode = null;
    this.fadeTimeout = null;
    this.eventController = new AbortController();

    this.#bindEvents();
    this.#bindLifecycleEvents();
  }

  // Attach media lifecycle events with automatic cleanup support
  #bindEvents() {
    const { signal } = this.eventController;

    this.audio.addEventListener("timeupdate", () => {
      if (typeof this.onTimeUpdate === "function") {
        this.onTimeUpdate({
          currentTime: this.audio.currentTime,
          duration: Number.isFinite(this.audio.duration) ? this.audio.duration : 0
        });
      }
    }, { signal });

    this.audio.addEventListener("ended", () => {
      clearTimeout(this.fadeTimeout);
      if (typeof this.onEnded === "function") {
        this.onEnded();
      }
    }, { signal });

    this.audio.addEventListener("waiting", () => {
      if (typeof this.onBuffering === "function") {
        this.onBuffering(true);
      }
    }, { signal });

    this.audio.addEventListener("playing", () => {
      if (typeof this.onBuffering === "function") {
        this.onBuffering(false);
      }
    }, { signal });
  }

  // Handle tab visibility, bfcache restoration, and mobile gesture unlocking
  #bindLifecycleEvents() {
    const { signal } = this.eventController;

    // Unlock suspended/interrupted AudioContext on next pointer or key gesture
    const unlockAudio = () => {
      if (this.audioCtx && this.audioCtx.state !== "running") {
        this.audioCtx.resume().catch(() => {});
      }
    };

    window.addEventListener("pointerup", unlockAudio, { signal, passive: true });
    window.addEventListener("keydown", unlockAudio, { signal, passive: true });

    // Handle tab switching or mobile screen lock
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        if (this.pauseOnHide && !this.audio.paused) {
          this.wasPlayingBeforeHide = true;
          this.pause(0.05);
        }
      } else if (document.visibilityState === "visible") {
        unlockAudio();
        if (this.pauseOnHide && this.wasPlayingBeforeHide) {
          this.wasPlayingBeforeHide = false;
          this.start(0.1).catch(() => {});
        }
      }
    }, { signal });

    // Cleanly handle back/forward cache (bfcache) transitions
    window.addEventListener("pagehide", (event) => {
      clearTimeout(this.fadeTimeout);
      if (!this.audio.paused) {
        this.wasPlayingBeforeHide = event.persisted;
        this.audio.pause();
      }
      if (this.ownsAudioCtx && this.audioCtx && this.audioCtx.state === "running") {
        this.audioCtx.suspend().catch(() => {});
      }
    }, { signal });

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        unlockAudio();
        if (this.pauseOnHide && this.wasPlayingBeforeHide) {
          this.wasPlayingBeforeHide = false;
          this.start(0.1).catch(() => {});
        }
      }
    }, { signal });
  }

  // Initializes the Web Audio graph once per HTMLAudioElement
  #initAudioGraph() {
    if (this.gainNode) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioContext();
      this.ownsAudioCtx = true;
    }

    this.sourceNode = this.audioCtx.createMediaElementSource(this.audio);
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.setValueAtTime(0.0001, this.audioCtx.currentTime);

    this.sourceNode.connect(this.gainNode);
    this.gainNode.connect(this.audioCtx.destination);
  }

  // Generates a Float32Array equal-power sine/cosine curve for constant perceived loudness
  static #createEqualPowerCurve(direction, startGain, endGain, steps = 128) {
    const curve = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const progress = i / (steps - 1);
      // Cosine curve for fade-out (1 -> 0), Sine curve for fade-in (0 -> 1)
      const factor = direction === "out"
        ? Math.cos(progress * 0.5 * Math.PI)
        : Math.sin(progress * 0.5 * Math.PI);

      curve[i] = Math.max(0.0001, startGain + (endGain - startGain) * (direction === "out" ? 1 - factor : factor));
    }
    return curve;
  }

  // Shared helper to fade out and execute a callback once silent
  #fadeOutAndRun(callback, customFadeTime = this.fadeTime) {
    clearTimeout(this.fadeTimeout);

    if (!this.audioCtx || this.audio.paused) {
      callback();
      return;
    }

    const now = this.audioCtx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.setTargetAtTime(0.0001, now, customFadeTime);

    this.fadeTimeout = setTimeout(() => {
      callback();
    }, customFadeTime * 3 * 1000);
  }

  // Start or resume playback with a smooth fade-in
  async start(customFadeTime = this.fadeTime) {
    clearTimeout(this.fadeTimeout);
    this.#initAudioGraph();

    if (this.audioCtx.state !== "running") {
      await this.audioCtx.resume();
    }

    const now = this.audioCtx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(Math.max(this.gainNode.gain.value, 0.0001), now);
    this.gainNode.gain.setTargetAtTime(Math.max(this.targetVolume, 0.0001), now, customFadeTime);

    await this.audio.play();
  }

  // Smoothly fade out and pause at the current position
  pause(customFadeTime = this.fadeTime) {
    this.#fadeOutAndRun(() => {
      this.audio.pause();
    }, customFadeTime);
  }

  // Smoothly fade out, pause, and reset playhead to 0
  stop(customFadeTime = this.fadeTime) {
    this.#fadeOutAndRun(() => {
      this.audio.pause();
      this.audio.currentTime = 0;
    }, customFadeTime);
  }

  // Swap the MP3 URL on the existing element without recreating the MediaElementSource
  async load(url, { autoplay = false } = {}) {
    clearTimeout(this.fadeTimeout);

    const swapSource = async () => {
      this.audio.pause();
      this.audio.src = url;
      this.audio.load();

      if (autoplay) {
        await this.start();
      }
    };

    if (this.audioCtx && !this.audio.paused) {
      return new Promise((resolve) => {
        this.#fadeOutAndRun(async () => {
          await swapSource();
          resolve();
        }, 0.05);
      });
    }

    await swapSource();
  }

  // Explicitly set looping state
  setLoop(enabled) {
    this.audio.loop = Boolean(enabled);
    return this.audio.loop;
  }

  // Toggle looping on/off and return the new state
  toggleLoop() {
    return this.setLoop(!this.audio.loop);
  }

  // Jump to a specific timestamp in seconds (clamped between 0 and duration)
  seek(seconds) {
    if (!Number.isFinite(seconds)) return;

    const maxTime = Number.isFinite(this.audio.duration) ? this.audio.duration : Infinity;
    this.audio.currentTime = Math.max(0, Math.min(seconds, maxTime));
  }

  // Jump backward by a given number of seconds (or reset to 0 if no argument passed)
  rewind(seconds = null) {
    if (seconds === null) {
      this.seek(0);
    } else {
      this.seek(this.audio.currentTime - seconds);
    }
  }

  // Adjust volume (0.0 to 1.0) smoothly without clicks
  setVolume(level) {
    this.targetVolume = Math.max(0, Math.min(1, level));

    if (this.audioCtx && this.gainNode && !this.audio.paused) {
      const now = this.audioCtx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
      this.gainNode.gain.setTargetAtTime(Math.max(this.targetVolume, 0.0001), now, 0.02);
    }
  }

  // Equal-power crossfade between two player instances over an exact duration (in seconds)
  static async crossfade(fromPlayer, toPlayer, duration = 2.0, { stopPrevious = true } = {}) {
    const fadeDuration = Math.max(0.05, duration);

    // 1. Schedule Equal-Power Fade-Out on outgoing player
    if (fromPlayer && !fromPlayer.audio.paused && fromPlayer.audioCtx && fromPlayer.gainNode) {
      clearTimeout(fromPlayer.fadeTimeout);
      const now = fromPlayer.audioCtx.currentTime;
      const startGain = Math.max(fromPlayer.gainNode.gain.value, 0.0001);
      const outCurve = StreamingMp3Player.#createEqualPowerCurve("out", startGain, 0.0001);

      fromPlayer.gainNode.gain.cancelScheduledValues(now);
      fromPlayer.gainNode.gain.setValueCurveAtTime(outCurve, now, fadeDuration);

      fromPlayer.fadeTimeout = setTimeout(() => {
        fromPlayer.audio.pause();
        if (stopPrevious) {
          fromPlayer.audio.currentTime = 0;
        }
      }, fadeDuration * 1000);
    }

    // 2. Schedule Equal-Power Fade-In on incoming player
    if (toPlayer) {
      clearTimeout(toPlayer.fadeTimeout);
      toPlayer.#initAudioGraph();

      if (toPlayer.audioCtx.state !== "running") {
        await toPlayer.audioCtx.resume();
      }

      const now = toPlayer.audioCtx.currentTime;
      const startGain = Math.max(toPlayer.gainNode.gain.value, 0.0001);
      const endGain = Math.max(toPlayer.targetVolume, 0.0001);
      const inCurve = StreamingMp3Player.#createEqualPowerCurve("in", startGain, endGain);

      toPlayer.gainNode.gain.cancelScheduledValues(now);
      toPlayer.gainNode.gain.setValueCurveAtTime(inCurve, now, fadeDuration);
      await toPlayer.audio.play();
    }
  }
  // Clean up listeners, nodes, timers, and owned audio context
  destroy() {
    clearTimeout(this.fadeTimeout);
    this.eventController.abort();
    this.audio.pause();
    this.audio.src = "";
    if (this.sourceNode) this.sourceNode.disconnect();
    if (this.gainNode) this.gainNode.disconnect();
    if (this.ownsAudioCtx && this.audioCtx && this.audioCtx.state !== "closed") {
      this.audioCtx.close();
    }
  }
}
