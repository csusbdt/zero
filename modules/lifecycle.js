// app.js

// Notes:
//
// o wakeLock is not automatically set unless set in initPage or by calling requestWakeLock directly
// o initPage should only be called once

export const audioCtx = new AudioContext();;
let pageController = new AbortController();
let wakeLockSentinel = null;
let wakeLockWanted = false;

let isNavigating = false;
let rafId = null;
let lastFrameTime = null;
let isLoopRunning = false;
let loopCallback = null;
let maxDeltaSec = 0.1;

function resetPageController() {
  pageController = new AbortController();
}

export function getPageSignal() {
  return pageController.signal;
}

export async function unlockAudio() {
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  return audioCtx;
}

export async function requestWakeLock() {
  wakeLockWanted = true;
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') {
    return null;
  }
  if (wakeLockSentinel && !wakeLockSentinel.released) {
    return wakeLockSentinel;
  }
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener(
      'release',
      () => {
        wakeLockSentinel = null;
      },
      { once: true }
    );
    return wakeLockSentinel;
  } catch {
    // Fails silently when battery saver is active or prior to user gesture on iOS
    return null;
  }
}

export async function releaseWakeLock() {
  wakeLockWanted = false;
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch {
      // Ignore if already released by OS
    }
    wakeLockSentinel = null;
  }
}

function tick(now) {
  if (!isLoopRunning) return;
  if (lastFrameTime === null) {
    lastFrameTime = now;
  }
  const rawDt = (now - lastFrameTime) / 1000;
  const dt = Math.min(Math.max(rawDt, 0), maxDeltaSec);
  lastFrameTime = now;
  loopCallback?.(dt, now);
  rafId = requestAnimationFrame(tick);
}

export function startLoop(onFrame, { maxDelta = 0.1 } = {}) {
  loopCallback = onFrame;
  maxDeltaSec = maxDelta;
  if (isLoopRunning) return;
  isLoopRunning = true;
  lastFrameTime = null;
  if (document.visibilityState === 'visible') {
    rafId = requestAnimationFrame(tick);
  }
}

export function stopLoop() {
  isLoopRunning = false;
  lastFrameTime = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function pauseLoopForHidden() {
  lastFrameTime = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function resumeLoopForVisible() {
  if (isLoopRunning && rafId === null) {
    lastFrameTime = null;
    rafId = requestAnimationFrame(tick);
  }
}

/////////////////////////////////////////////////////////////////////////////////
//
// init
//
/////////////////////////////////////////////////////////////////////////////////

function defaultErrorHandler(error, context) {
  console.error(`[app.js] Error during ${context.phase}:`, error);
}

export function initPage({
  //onShow,
  //onHide,
  onFrame,
  onInput,
  maxDelta = 0.1,
  keepAwake = false,
  onError = defaultErrorHandler
} = {}) {
  wakeLockWanted = keepAwake;
  // Synchronize animation loop, audio, and wake lock on tab visibility changes
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') {
      pauseLoopForHidden();
      if (audioCtx?.state === 'running') {
        await audioCtx.suspend().catch(() => {});
      }
    } else {
      resumeLoopForVisible();
      if (audioCtx?.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      if (wakeLockWanted) {
        await requestWakeLock();
      }
    }
  });
  // First-gesture fallback to unlock Web Audio and WakeLock on iOS Safari/Chrome
  const handleFirstGesture = async (event) => {
    if (audioCtx?.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    if (wakeLockWanted) {
      await requestWakeLock();
    }
    onInput?.(event);
  };
  window.addEventListener('pointerup', handleFirstGesture, { passive: true });
  window.addEventListener('pageshow', async (event) => {
    isNavigating = false;
    if (event.persisted) {
      resetPageController();
      if (audioCtx?.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
    }
    if (wakeLockWanted) {
      await requestWakeLock();
    }
    if (onFrame) {
      startLoop(onFrame, { maxDelta });
    }
  });
  window.addEventListener('pagehide', async (event) => {
    pauseLoopForHidden();
    if (wakeLockSentinel) {
      await wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
    if (event.persisted) {
      audioCtx?.suspend().catch(() => {});
    } else {
      stopLoop();
      audioCtx?.close().catch(() => {});
      audioCtx = null;
    }
  });
  startLoop(onFrame);
}
