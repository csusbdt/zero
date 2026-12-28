// helpers.js

export function draw(os) {
  if (!Array.isArray(os)) os = [ os ];
  os.forEach(o => o.draw());
}

export function play(os) {
  if (!Array.isArray(os)) os = [ os ];
  os.forEach(o => o.play());
}

export function pause(os) {
  if (!Array.isArray(os)) os = [ os ];
  os.forEach(o => o.pause());
}

export function goto(page) { location.href = page; }

export function goto_tab(url) {
  window.open(url, '_blank', 'noopener,noreferrer');  
}

export function numbered_url_sequence(prefix, start, end, suffix) {
  function countDigits(n) {
    if (n === 0) return 1;
    return Math.floor(Math.log10(n)) + 1;
  }
  const digits = countDigits(end);
  if (end === undefined) throw new Error('end undefined in numbered_url_sequence');
  const seq = [];
  for (let i = start; i < end + 1; ++i) {
    let url = prefix;
    url += String(i).padStart(digits, '0');
    url += suffix;
    seq.push(url);
  }
  return seq;
}

export function gain_from_int(i, max) {
  return Math.pow(i / max, 2);
}

export async function insert_delay(ms) {
  await new Promise(resolve => setTimeout(resolve, ms));
}

// See http://www.phy.mtu.edu/~suits/NoteFreqCalcs.html
export function freq(octave_steps, base_frequency, steps) {
	return base_frequency * Math.pow(Math.pow(2, 1 / octave_steps), steps);
};

