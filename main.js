// main.js

/////////////////////////////////////////////////////////////////////////////////////////
//
// canvas
//
/////////////////////////////////////////////////////////////////////////////////////////

const canvas           = document.querySelector('canvas');
const canvas_context   = canvas.getContext('2d', { alpha: false, desynchronized: true });

const bg_color = "#FAF9F6";
export function fill_canvas(color = bg_color) {
  canvas_context.fillStyle = color;
  canvas_context.fillRect(0, 0, canvas.width, canvas.height);
};

fill_canvas();

/////////////////////////////////////////////////////////////////////////////////////////
//
// audio
//
/////////////////////////////////////////////////////////////////////////////////////////

let is_audio_unlocked  = false;

export const audio = new AudioContext({ latencyHint: 'interactive' });

const limiter = audio.createDynamicsCompressor();
limiter.threshold.value = -3.0; // Start compressing just below 0 dBFS
limiter.knee.value = 0.0;       // Hard knee for true limiting
limiter.ratio.value = 20.0;     // High ratio acts as a peak limiter
limiter.attack.value = 0.001;   // 1ms attack catches instant tap transients
limiter.release.value = 0.05;   // 50ms release recovers quickly between rapid taps
limiter.connect(audio.destination);

export const master_gain = audio.createGain();
master_gain.gain.value = 1.0;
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

export function play_sound(buffer, gain = 1) {
  if (audio.state === 'suspended') {
    audio.resume();
  }
  const gain_node = audio.createGain();
  gain_node.gain.value = gain || 1;
  gain_node.connect(master_gain);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  // Optional: tiny pitch variation (±2%) prevents robotic "machine-gun" phasing on rapid taps
  source.playbackRate.value = 0.98 + Math.random() * 0.04;
  source.connect(gain_node);
  source.start(audio.currentTime);
  // Clean up graph references automatically once playback ends
  source.onended = () => {
    gain_node.disconnect();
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

export function play_bop(gain) {
  play_sound(bop_buffer, gain = .5);
}

const thud_buffer = ((audioCtx) => {
    const duration = 0.28; // seconds
    const sampleRate = audio.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = audio.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Pitch sweep parameters (Hz) for the low-end body
    const startFreq = 135;
    const endFreq = 32;
    let phase = 0;
    // Simple one-pole low-pass filter state for the impact transient
    let filteredNoise = 0;
    const filterAlpha = 0.18;
    for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        // 1. Low-end body: Exponential pitch drop
        const currentFreq = endFreq + (startFreq - endFreq) * Math.exp(-t * 32);
        phase += (2 * Math.PI * currentFreq) / sampleRate;
        // Quick 3ms fade-in to prevent an initial click, followed by exponential decay
        const attack = Math.min(1, t / 0.003);
        const bodyEnv = attack * Math.exp(-t * 14);
        const body = Math.sin(phase) * bodyEnv;
        // 2. Impact transient: Very brief muffled noise burst
        const whiteNoise = Math.random() * 2 - 1;
        filteredNoise += filterAlpha * (whiteNoise - filteredNoise);
        const impactEnv = Math.exp(-t * 75);
        const impact = filteredNoise * impactEnv * 0.45;
        // Combine and apply subtle soft-clipping for extra weight
        const sample = (body + impact) * 1.15;
        data[i] = Math.tanh(sample);
    }
    return buffer;
})(audio);

export function play_thud(gain = .5) {  
  play_sound(thud_buffer, gain);
}

/////////////////////////////////////////////////////////////////////////////////////////
//
// input
//
/////////////////////////////////////////////////////////////////////////////////////////

let input = null;

export function set_input(f) { input = f; }

let bounding_rect = canvas.getBoundingClientRect();
const update_bounding_rect = () => { bounding_rect = canvas.getBoundingClientRect(); };
window.addEventListener('resize', update_bounding_rect, { passive: true });

window.addEventListener('pointerdown', (e) => {
  // constrain scroll to canvas
  canvas.setPointerCapture(e.pointerId);
  // ignore right-clicks
  if (!e.isPrimary && e.pointerType === 'mouse') return;
  unlock_audio();
  const x = Math.floor((e.clientX - bounding_rect.left) * (canvas.width / bounding_rect.width));
  const y = Math.floor((e.clientY - bounding_rect.top) * (canvas.height / bounding_rect.height));
  input?.({x: x, y: y});
});

/////////////////////////////////////////////////////////////////////////////////////////
//
// load
//
/////////////////////////////////////////////////////////////////////////////////////////

export class Img {
  static #hit_canvas = document.createElement('canvas');
  static #hit_context = Img.#hit_canvas.getContext('2d', { willReadFrequently: true }); 
  #image;
  constructor(image) {
    this.#image = image;
  }
  draw() {
    canvas_context.drawImage(this.#image, 0, 0);
  }
  hit(p) {
    const x = p.x;
    const y = p.y;
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
      return false;
    }
    const ctx = Img.#hit_context;
    ctx.clearRect(0, 0, 1, 1);
    ctx.drawImage(this.#image, x, y, 1, 1, 0, 0, 1, 1);
    if (ctx.getImageData(0, 0, 1, 1).data[3] !== 0) {
      return true;
    } else {
      return false;
    }
  }
}

async function fetch_with_timeout(url, timeout = 8000) {
  const signal = AbortSignal.timeout(timeout);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response;
}

async function load_image(url) {
  const response = await fetch_with_timeout(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${resource}`);
  }
  const blob = await response.blob();
  const object_url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = object_url;
    await image.decode();
    return new Img(image);
  } finally {
    URL.revokeObjectURL(object_url);
  }
}

async function load_audio(url) {
  const response = await fetch_with_timeout(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${resource}`);
  }
  const array_buffer = await response.arrayBuffer();
  return audio.decodeAudioData(array_buffer);
}

export async function load_assets(urls) {
  const assets = urls.map(url => {
    if (url.endsWith(".png")) {
      return load_image(url);
    } else if (url.endsWith(".wav")) {
      return load_audio(url);
    } else {
      throw new Error("unloadable file: `${url}`");
    }
  });
  return await Promise.all(assets);
}
