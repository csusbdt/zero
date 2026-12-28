import { getPageSignal, audioCtx, unlockAudio, requestWakeLock, releaseWakeLock } from "./lifecycle.js";

const music_gain_node = audioCtx.createGain();
music_gain_node.connect(audioCtx.destination);

export function set_music_gain(gain_value) {
  const now = audioCtx.currentTime;
  music_gain_node.gain.linearRampToValueAtTime(gain_value, now + .01);
}

export class Music {
  #source = null;
  #abort_controller = null;
  #gainNode;
  #looping = false;
  #gain;
  #fadeTimeout = null;

  constructor(audio_buffer, { gain = 1, destination = audioCtx.destination } = {}) {
    this.audio_buffer = audio_buffer;
    this.time_started = null;
    this.time_played = 0;
    this.#gain = gain;
    this.#gainNode = audioCtx.createGain();
    this.#gainNode.gain.value = gain;
    this.#gainNode.connect(music_gain_node);
  }

  play(on_end = null, { looping = false, fadeDuration = 0.015 } = {}) {
    unlockAudio();
    requestWakeLock();
    
    this.#clearFadeTimeout();
    if (this.#source !== null) {
      this.#cleanupSource();
    }

    this.#looping = looping;

    const now = audioCtx.currentTime;
    const gainParam = this.#gainNode.gain;
    gainParam.cancelScheduledValues(now);
    if (fadeDuration > 0) {
      gainParam.setValueAtTime(0, now);
      gainParam.linearRampToValueAtTime(this.#gain, now + fadeDuration);
    } else {
      gainParam.setValueAtTime(this.#gain, now);
    }

    const source = audioCtx.createBufferSource();
    source.buffer = this.audio_buffer;
    source.loop = this.#looping;
    source.connect(this.#gainNode);
    this.#abort_controller = new AbortController();

    source.addEventListener("ended", () => {
      this.#abort_controller = null;
      releaseWakeLock();
      this.#source = null;
      this.time_started = null;
      this.time_played = 0;
      on_end?.();
    }, { once: true, signal: this.#abort_controller.signal });

    source.start(0, this.time_played);
    this.#source = source;
    this.time_started = now;
  }

  pause(fadeDuration = 0.015) {
    this.#abort_controller.abort();
    this.#abort_controller = null;
    releaseWakeLock();
    if (this.#source === null) return;
    this.#clearFadeTimeout();
    const now = audioCtx.currentTime;
    const elapsed = now - this.time_started;
    this.time_played = (this.time_played + elapsed) % this.audio_buffer.duration;
    this.time_started = null;
    if (fadeDuration > 0) {
      const gainParam = this.#gainNode.gain;
      gainParam.cancelScheduledValues(now);
      gainParam.setValueAtTime(gainParam.value, now);
      gainParam.linearRampToValueAtTime(0, now + fadeDuration);
      this.#fadeTimeout = setTimeout(() => {
        this.#cleanupSource();
        this.#fadeTimeout = null;
      }, fadeDuration * 1000);
    } else {
      this.#cleanupSource();
    }
  }

  stop(fadeDuration = 0.015) {
    this.#abort_controller.abort();
    this.#abort_controller = null;
    releaseWakeLock();
    this.#clearFadeTimeout();
    this.time_started = null;
    this.time_played = 0;
    if (this.#source === null) return;
    if (fadeDuration > 0) {
      const now = audioCtx.currentTime;
      const gainParam = this.#gainNode.gain;
      gainParam.cancelScheduledValues(now);
      gainParam.setValueAtTime(gainParam.value, now);
      gainParam.linearRampToValueAtTime(0, now + fadeDuration);
      this.#fadeTimeout = setTimeout(() => {
        this.#cleanupSource();
        this.#fadeTimeout = null;
      }, fadeDuration * 1000);
    } else {
      this.#cleanupSource();
    }
  }

  connect(destinationNode) {
    this.#gainNode.disconnect();
    this.#gainNode.connect(destinationNode);
  }

  dispose() {
    this.#abort_controller = null;
    this.#clearFadeTimeout();
    this.#cleanupSource();
    this.#gainNode?.gain.cancelScheduledValues(audioCtx.currentTime);
    this.#gainNode?.disconnect();
    this.#gainNode = null;
    this.audio_buffer = null;
    this.time_started = null;
    this.time_played = 0;
  }

  #clearFadeTimeout() {
    if (this.#fadeTimeout !== null) {
      clearTimeout(this.#fadeTimeout);
      this.#fadeTimeout = null;
    }
  }

  #cleanupSource() {
    if (this.#source !== null) {
      try {
        this.#source.stop();
      } catch {
        // Ignore if already stopped
      }
      this.#source.disconnect();
      this.#source = null;
    }
  }

  get currentTime() {
    if (this.#source === null || this.time_started === null) {
      return this.time_played;
    }
    const elapsed = audioCtx.currentTime - this.time_started;
    return (this.time_played + elapsed) % this.audio_buffer.duration;
  }

  set currentTime(seconds) {
    const duration = this.audio_buffer.duration;
    const clamped = Math.max(0, Math.min(seconds, duration));
    const wasPlaying = this.playing;
    if (wasPlaying) {
      this.#cleanupSource();
    }
    this.time_played = clamped;
    this.time_started = null;
    if (wasPlaying) {
      this.play(this.#looping, 0.01);
    }
  }

  get duration() {
    return this.audio_buffer.duration;
  }

  get gain() {
    return this.#gain;
  }

  set gain(value) {
    this.#gain = value;
    if (this.#source === null) return;
    const now = audioCtx.currentTime;
    this.#gainNode.gain.cancelScheduledValues(now);
    this.#gainNode.gain.setValueAtTime(this.#gainNode.gain.value, now);
    this.#gainNode.gain.linearRampToValueAtTime(value, now + 0.015);
  }

  get paused() {
    return this.#source === null && this.time_played > 0
  }

  get playing() {
    return this.#source !== null && this.time_started !== null;
  }

  get looping() {
    return this.#looping;
  }

  set looping(value) {
    this.#looping = value;
    if (this.#source !== null) this.#source.loop = value;
  }

  get ending() {
    if (this.#source === null) return false;
      return !this.#looping;
  }

  set ending(value) {
    this.#looping = !value;
    if (this.#source !== null) this.#source.loop = !value;
  }
}


// AI Code:


/////////////////////////////////////////////////////////////////////////////////
//
// playBuffer
//
/////////////////////////////////////////////////////////////////////////////////

// export async function playBuffer(
//   buffer,
//   {
//     gain = 1,
//     fadeIn = 0.005,
//     fadeOut = 0.01,
//     playbackRate = 1,
//     loop = false,
//     loopStart = 0,
//     loopEnd = buffer.duration,
//     offset = 0,
//   } = {}
// ) {
//   const ctx = await unlockAudio();
//   const targetGain = Math.max(gain, 0.0001);

//   let source = null;
//   let gainNode = null;
//   let startTime = 0;
//   let pausedOffset = Math.max(0, Math.min(offset, buffer.duration));
//   let isLooping = loop;
//   let state = 'stopped'; // 'playing' | 'paused' | 'stopped'

//   let resolveFinished;
//   const finished = new Promise((resolve) => {
//     resolveFinished = resolve;
//   });

//   function getCurrentOffset() {
//     if (state !== 'playing') return pausedOffset;

//     const elapsedBufferSec = (ctx.currentTime - startTime) * playbackRate;
//     const rawPos = pausedOffset + elapsedBufferSec;

//     if (!isLooping) {
//       return Math.min(rawPos, buffer.duration);
//     }

//     const span = Math.max(loopEnd - loopStart, 0.0001);
//     if (rawPos < loopEnd) return rawPos;
//     return loopStart + ((rawPos - loopStart) % span);
//   }

//   function scheduleTailFade(node, currentOffset) {
//     const t = ctx.currentTime;
//     const remaining = (buffer.duration - currentOffset) / playbackRate;
//     const fadeStart = Math.max(t, t + remaining - fadeOut);

//     node.gain.cancelScheduledValues(t);
//     node.gain.setValueAtTime(node.gain.value, t);
//     node.gain.setValueAtTime(targetGain, fadeStart);
//     node.gain.linearRampToValueAtTime(0.0001, fadeStart + fadeOut);
//   }

//   function startNode(atOffset) {
//     const now = ctx.currentTime;
//     startTime = now;
//     pausedOffset = atOffset;
//     state = 'playing';

//     const src = ctx.createBufferSource();
//     src.buffer = buffer;
//     src.playbackRate.value = playbackRate;
//     src.loop = isLooping;
//     src.loopStart = loopStart;
//     src.loopEnd = loopEnd;

//     const gn = ctx.createGain();
//     gn.gain.setValueAtTime(0.0001, now);
//     gn.gain.linearRampToValueAtTime(targetGain, now + fadeIn);

//     if (!isLooping) {
//       scheduleTailFade(gn, atOffset);
//     }

//     src.connect(gn);
//     gn.connect(ctx.destination);

//     // Silence natural onended callback when manually pausing/stopping
//     src.onended = () => {
//       src.disconnect();
//       gn.disconnect();
//       if (state === 'playing') {
//         state = 'stopped';
//         pausedOffset = 0;
//         resolveFinished();
//       }
//     };

//     source = src;
//     gainNode = gn;
//     src.start(now, atOffset);
//   }

//   startNode(pausedOffset);

//   return {
//     finished,
//     get state() {
//       return state;
//     },
//     get currentTime() {
//       return getCurrentOffset();
//     },
//     get duration() {
//       return buffer.duration;
//     },
//     get loop() {
//       return isLooping;
//     },
//     setLoop(shouldLoop) {
//       if (isLooping === shouldLoop) return;
//       isLooping = shouldLoop;

//       if (state !== 'playing' || !source || !gainNode) return;
//       source.loop = shouldLoop;

//       const t = ctx.currentTime;
//       if (shouldLoop) {
//         gainNode.gain.cancelScheduledValues(t);
//         gainNode.gain.setValueAtTime(gainNode.gain.value, t);
//         gainNode.gain.linearRampToValueAtTime(targetGain, t + 0.01);
//       } else {
//         scheduleTailFade(gainNode, getCurrentOffset());
//       }
//     },
//     toggleLoop() {
//       this.setLoop(!isLooping);
//       return isLooping;
//     },
//     pause(pauseFadeOut = fadeOut) {
//       if (state !== 'playing' || !source || !gainNode) return;

//       pausedOffset = getCurrentOffset();
//       state = 'paused';

//       // Clear onended before stopping so finished promise stays pending
//       const activeSrc = source;
//       const activeGain = gainNode;
//       activeSrc.onended = null;
//       source = null;
//       gainNode = null;

//       const t = ctx.currentTime;
//       activeGain.gain.cancelScheduledValues(t);
//       activeGain.gain.setValueAtTime(activeGain.gain.value, t);
//       activeGain.gain.linearRampToValueAtTime(0.0001, t + pauseFadeOut);
//       activeSrc.stop(t + pauseFadeOut);

//       setTimeout(() => {
//         activeSrc.disconnect();
//         activeGain.disconnect();
//       }, (pauseFadeOut + 0.02) * 1000);
//     },
//     async resume() {
//       if (state !== 'paused') return;
//       await unlockAudio();
//       startNode(pausedOffset);
//     },
//     async togglePlay() {
//       if (state === 'playing') {
//         this.pause();
//       } else if (state === 'paused') {
//         await this.resume();
//       }
//       return state;
//     },
//     stop(stopFadeOut = fadeOut) {
//       if (state === 'stopped') return;

//       const wasPlaying = state === 'playing';
//       state = 'stopped';
//       pausedOffset = 0;

//       if (wasPlaying && source && gainNode) {
//         const activeSrc = source;
//         const activeGain = gainNode;
//         activeSrc.onended = null;
//         source = null;
//         gainNode = null;

//         const t = ctx.currentTime;
//         activeGain.gain.cancelScheduledValues(t);
//         activeGain.gain.setValueAtTime(activeGain.gain.value, t);
//         activeGain.gain.linearRampToValueAtTime(0.0001, t + stopFadeOut);
//         activeSrc.stop(t + stopFadeOut);

//         setTimeout(() => {
//           activeSrc.disconnect();
//           activeGain.disconnect();
//         }, (stopFadeOut + 0.02) * 1000);
//       }

//       resolveFinished();
//     },
//   };
// }

// export async function playAndNavigate(
//   buffer,
//   targetUrl,
//   { maxWaitMs = 1500, ...playOptions } = {}
// ) {
//   if (isNavigating) return;
//   isNavigating = true;

//   try {
//     const fallbackTimer = new Promise((resolve) =>
//       setTimeout(resolve, maxWaitMs)
//     );
//     const player = await playBuffer(buffer, { ...playOptions, loop: false });
//     await Promise.race([player.finished, fallbackTimer]);
//   } catch {
//     // Proceed even if audio playback fails
//   }
//   window.location.assign(targetUrl);
// }
