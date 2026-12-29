// modules/music.js

export class StreamingMp3Player {
  constructor(audioContext, options = {}) {
    if (!(audioContext instanceof BaseAudioContext)) {
      throw new TypeError('StreamingMp3Player requires a valid AudioContext instance.');
    }

    this.ctx = audioContext;
    this.fadeDuration = options.fadeDuration ?? 0.05;
    this.volume = options.volume ?? 1.0;
    this.loop = options.loop ?? false;

    // Callbacks
    this.onTimeUpdate = options.onTimeUpdate ?? null;
    this.onEnded = options.onEnded ?? null;
    this.onBuffering = options.onBuffering ?? null;

    // Internal state
    this.audio = new Audio();
    this.audio.crossOrigin = options.crossOrigin ?? 'anonymous';
    this.audio.preload = 'auto';
    this.audio.loop = this.loop;

    this.sourceNode = this.ctx.createMediaElementSource(this.audio);
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime);

    this.sourceNode.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);

    this.isPlaying = false;
    this._resumeOnRestore = false;
    this._fadeTimer = null;

    this._bindAudioEvents();
    this._bindLifecycleEvents();

    if (options.url) {
      this.load(options.url);
    }
  }

  _bindAudioEvents() {
    this._onTimeUpdate = () => {
      if (this.onTimeUpdate) {
        this.onTimeUpdate(this.audio.currentTime, this.audio.duration || 0);
      }
    };

    this._onEnded = () => {
      if (!this.loop) {
        this.isPlaying = false;
      }
      if (this.onEnded) {
        this.onEnded();
      }
    };

    this._onWaiting = () => {
      if (this.onBuffering) this.onBuffering(true);
    };

    this._onPlaying = () => {
      if (this.onBuffering) this.onBuffering(false);
    };

    this.audio.addEventListener('timeupdate', this._onTimeUpdate);
    this.audio.addEventListener('ended', this._onEnded);
    this.audio.addEventListener('waiting', this._onWaiting);
    this.audio.addEventListener('playing', this._onPlaying);
  }

  _bindLifecycleEvents() {
    this._onPageHide = () => {
      if (this.isPlaying || !this.audio.paused) {
        this._resumeOnRestore = true;
        clearTimeout(this._fadeTimer);
        const now = this.ctx.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(0, now);
        this.audio.pause();
        this.isPlaying = false;
      } else {
        this._resumeOnRestore = false;
      }
    };

    this._onPageShow = (event) => {
      if (event.persisted && this._resumeOnRestore) {
        this._resumeOnRestore = false;
        this.play().catch(() => {
          // Browser blocked auto-resume without a new user gesture;
          // audio.currentTime remains preserved for manual play().
        });
      }
    };

    window.addEventListener('pagehide', this._onPageHide);
    window.addEventListener('pageshow', this._onPageShow);
  }

  load(url) {
    clearTimeout(this._fadeTimer);
    this.audio.pause();
    this.isPlaying = false;
    this._resumeOnRestore = false;
    this.gainNode.gain.cancelScheduledValues(this.ctx.currentTime);
    this.gainNode.gain.setValueAtTime(0, this.ctx.currentTime);

    this.audio.src = url;
    this.audio.load();
  }

  async play(fadeDuration = this.fadeDuration) {
    clearTimeout(this._fadeTimer);
    const now = this.ctx.currentTime;

    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(this.volume, now + fadeDuration);

    await this.audio.play();
    this.isPlaying = true;
  }

  pause(fadeDuration = this.fadeDuration) {
    if (!this.isPlaying && this.audio.paused) return;

    clearTimeout(this._fadeTimer);
    const now = this.ctx.currentTime;

    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(0, now + fadeDuration);

    this.isPlaying = false;
    this._fadeTimer = setTimeout(() => {
      this.audio.pause();
    }, fadeDuration * 1000);
  }

  stop(fadeDuration = this.fadeDuration) {
    clearTimeout(this._fadeTimer);
    const now = this.ctx.currentTime;

    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(0, now + fadeDuration);

    this.isPlaying = false;
    this._resumeOnRestore = false;
    this._fadeTimer = setTimeout(() => {
      this.audio.pause();
      this.audio.currentTime = 0;
    }, fadeDuration * 1000);
  }

  rewind(seconds = 10) {
    this.seek(Math.max(0, this.audio.currentTime - seconds));
  }

  seek(time) {
    if (!Number.isFinite(time)) return;
    const duration = this.audio.duration || 0;
    this.audio.currentTime = Math.min(Math.max(0, time), duration);
  }

  setVolume(value, rampTime = 0.02) {
    this.volume = Math.min(Math.max(0, value), 1);
    if (this.isPlaying) {
      const now = this.ctx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
      this.gainNode.gain.linearRampToValueAtTime(this.volume, now + rampTime);
    }
  }

  setLoop(enabled) {
    this.loop = Boolean(enabled);
    this.audio.loop = this.loop;
  }

  toggleLoop() {
    this.setLoop(!this.loop);
    return this.loop;
  }

  async crossfadeTo(targetPlayer, duration = 1.5, steps = 60) {
    const outCurve = new Float32Array(steps);
    const inCurve = new Float32Array(steps);

    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      outCurve[i] = Math.cos(t * 0.5 * Math.PI) * this.volume;
      inCurve[i] = Math.sin(t * 0.5 * Math.PI) * targetPlayer.volume;
    }

    const now = this.ctx.currentTime;
    clearTimeout(this._fadeTimer);
    clearTimeout(targetPlayer._fadeTimer);

    targetPlayer.gainNode.gain.cancelScheduledValues(now);
    targetPlayer.gainNode.gain.setValueAtTime(0, now);
    await targetPlayer.audio.play();
    targetPlayer.isPlaying = true;
    targetPlayer.gainNode.gain.setValueCurveAtTime(inCurve, now, duration);

    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueCurveAtTime(outCurve, now, duration);
    this.isPlaying = false;

    this._fadeTimer = setTimeout(() => {
      this.audio.pause();
      this.audio.currentTime = 0;
    }, duration * 1000);
  }

  destroy() {
    clearTimeout(this._fadeTimer);
    this.audio.pause();
    this.audio.src = '';

    this.audio.removeEventListener('timeupdate', this._onTimeUpdate);
    this.audio.removeEventListener('ended', this._onEnded);
    this.audio.removeEventListener('waiting', this._onWaiting);
    this.audio.removeEventListener('playing', this._onPlaying);

    window.removeEventListener('pagehide', this._onPageHide);
    window.removeEventListener('pageshow', this._onPageShow);

    this.sourceNode.disconnect();
    this.gainNode.disconnect();
  }
}
