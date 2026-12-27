// index.js

import { get, set } from "./modules/state.js";
//import { start_zero } from "./zero.js";

/////////////////////////////////////////////////////////////////////////////////////////
//
// canvas
//
/////////////////////////////////////////////////////////////////////////////////////////

const canvas           = document.querySelector('canvas');
const canvas_context   = canvas.getContext('2d', { alpha: false, desynchronized: true });

const bg_color = "#FAF9F6";
function fill_canvas(color = bg_color) {
  canvas_context.fillStyle = color;
  canvas_context.fillRect(0, 0, canvas.width, canvas.height);
};

fill_canvas();

function draw(image) {
  canvas_context.draw(image, 0, 0);
}

/////////////////////////////////////////////////////////////////////////////////////////
//
// audio
//
/////////////////////////////////////////////////////////////////////////////////////////

let is_audio_unlocked  = false;

const audio = new AudioContext({ latencyHint: 'interactive' });

const limiter = audio.createDynamicsCompressor();
limiter.threshold.value = -3.0; // Start compressing just below 0 dBFS
limiter.knee.value = 0.0;       // Hard knee for true limiting
limiter.ratio.value = 20.0;     // High ratio acts as a peak limiter
limiter.attack.value = 0.001;   // 1ms attack catches instant tap transients
limiter.release.value = 0.05;   // 50ms release recovers quickly between rapid taps
limiter.connect(audio.destination);

const master_gain = audio.createGain();
master_gain.gain.value = 0.8;
master_gain.connect(limiter);

function unlock_audio() {
    if (is_audio_unlocked) return;
    if (audio.state === 'suspended') {
        audio.resume();
    }
    // Create a 1-frame, 1-channel silent buffer (all zeros by default)
    const silent_buffer = audio.createBuffer(1, 1, audio.sampleRate);
    const source = audio.createBufferSource();
    source.buffer = silent_buffer;
    source.connect(audio.destination);
    // Start immediately and clean up once finished
    source.start(0);
    source.onended = () => {
        source.disconnect();
        is_audio_unlocked = true;
    };
}

function play_sound(buffer) {
    if (audio.state === 'suspended') {
        audio.resume();
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;

    // Optional: tiny pitch variation (±2%) prevents robotic "machine-gun" phasing on rapid taps
    source.playbackRate.value = 0.98 + Math.random() * 0.04;

    source.connect(master_gain);
    source.start(audio.currentTime);

    // Clean up graph references automatically once playback ends
    source.onended = () => {
        source.disconnect();
    };
}

const bop_buffer = ((audioCtx) => {
  const duration = 0.095; // 95ms keeps it snappy and buoyant
  const sampleRate = audioCtx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const progress = i / length;
    // 1. Upward bubble sweep: rises smoothly from 340Hz up to ~780Hz
    // Using progress^1.6 makes the pitch bend accelerate right at the "pop"
    const freq = 340 + 440 * Math.pow(progress, 1.6);
    phase += (2 * Math.PI * freq) / sampleRate;
    // 2. Round, buoyant envelope: gentle 6ms swell and a crisp tail release
    const attack = Math.min(1, t / 0.006);
    const release = Math.pow(1 - progress, 1.4);
    const envelope = attack * release;
    // Pure sine wave keeps the bubble tone glassy and bright without harsh grit
    data[i] = Math.sin(phase) * envelope * 0.85;
  }
  return buffer;
})(audio);

export function play_bop() {  
  play_sound(bop_buffer);
}

/////////////////////////////////////////////////////////////////////////////////////////
//
// events
//
/////////////////////////////////////////////////////////////////////////////////////////

let bounding_rect = canvas.getBoundingClientRect();
const update_bounding_rect = () => { bounding_rect = canvas.getBoundingClientRect(); };
window.addEventListener('resize', update_bounding_rect, { passive: true });

export let pointerdown_handler = () => {
  play_bop();
};

window.addEventListener('pointerdown', (e) => {
  // constrain scroll to canvas
  canvas.setPointerCapture(e.pointerId);
  // ignore right-clicks
  if (!e.isPrimary && e.pointerType === 'mouse') return;
  unlock_audio();
  const x = (e.clientX - bounding_rect.left) * (canvas.width / bounding_rect.width);
  const y = (e.clientY - bounding_rect.top) * (canvas.height / bounding_rect.height);
  pointerdown_handler?.(x, y);
});
