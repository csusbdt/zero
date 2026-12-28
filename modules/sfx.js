import { audioCtx, pageController } from './lifecycle.js';
import { app_get } from "../modules/state.js";
import { gain_from_int } from "../modules/helpers.js";


// const sfx_gain_node = audioCtx.createGain();
// sfx_gain_node.connect(audioCtx.destination);

// export function set_sfx_gain(gain) {
//   sfx_gain_node.gain.value = gain;
// }

const sfx_gain_node = audioCtx.createGain();
sfx_gain_node.connect(audioCtx.destination);

function bop_gain() {
  const i = app_get("sfx_gain_i_bop", 3);
  const max = app_get("sfx_gain_max_bop", 5);
  return gain_from_int(i, max);
}

export function play_bop(on_end = null, options = {}) {
  const { gain = bop_gain() } = options;
  const oscillator   = audioCtx.createOscillator();
  const gainNode    = audioCtx.createGain();
  const start_time   = audioCtx.currentTime;
  const end_time     = start_time + 0.15;
  oscillator.type    = 'sine'; 
  oscillator.frequency.setValueAtTime(300, start_time);
  oscillator.frequency.exponentialRampToValueAtTime(900, end_time);
  gainNode.gain.setValueAtTime(gain, start_time);
  gainNode.gain.setValueAtTime(gain, start_time + 0.03);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, end_time);
  oscillator.connect(gainNode);
  gainNode.connect(sfx_gain_node);
  oscillator.addEventListener("ended", e => {
    oscillator.disconnect();
    gainNode.disconnect();
    on_end?.();
  }, { once: true, signal: pageController.signal }); 
  oscillator.start(start_time);
  oscillator.stop(end_time);
}

function thud_gain() {
  const i = app_get("sfx_gain_i_thud", 3);
  const max = app_get("sfx_thud_max_thud", 5);
  return gain_from_int(i, max);
}

export function play_thud(on_end = null, options = {}) {
  const { gain = thud_gain() } = options;
  const oscillator  = audioCtx.createOscillator();
  const gainNode   = audioCtx.createGain();
  const start_time  = audioCtx.currentTime;
  const end_time    = start_time + 0.15;	
  oscillator.type   = 'sine';
  oscillator.frequency.setValueAtTime(130, start_time);
  oscillator.frequency.exponentialRampToValueAtTime(30, end_time);
  gainNode.gain.setValueAtTime(gain, start_time);
  gainNode.gain.exponentialRampToValueAtTime(0.001, end_time);
  oscillator.connect(gainNode);
  gainNode.connect(sfx_gain_node);
  oscillator.addEventListener("ended", e => {
    oscillator.disconnect();
    gainNode.disconnect();
    on_end?.();
  }, { once: true, signal: pageController.signal }); 
  oscillator.start(start_time);
  oscillator.stop(end_time);
}
