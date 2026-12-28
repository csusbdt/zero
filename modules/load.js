// modules/load.js

import { Img } from "./objs.js";

// export async function load_assets(urls) {
//   if (Array.isArray(urls)) {
//     return await Promise.all(urls.map(async url => await load_url(url)));
//   } else {
//     const entries = await Promise.all(
//       Object.entries(urls).map(async ([key, url]) => [key, await load_url(url)])
//     );
//     return Object.fromEntries(entries);
//   }
// }

export async function load_assets(url) {
  if (typeof url === "string") {
    return await load_url(url);
  }
  else if (Array.isArray(url)) {
    return await Promise.all(url.map(async u => await load_assets(u)));
  } else {
    const entries = await Promise.all(
      Object.entries(urls).map(async ([key, url]) => [key, await load_url(url)])
    );
    return Object.fromEntries(entries);
  }
}

export const load_url = async url => {
  if (url === undefined) {
    throw new Error("url undefined in load_url");
  }
  if (Array.isArray(url)) {
    return await Promise.all(url.map(async u => await load_url(u)));
  }
  const type = infer_asset_type(url);
  if (type === 'audio') {
    const audio_buffer = await loadAudioBuffer(url);
    return new Music(audio_buffer);
  } else if (type === 'image') {
    const image = await loadImage(url);
    return new Img(image);
  } else if (type === 'json') {
    const res = await fetchWithTimeout(url);
    const obj = await res.json();
    return obj;
  } else if (type === 'module') {
    //const module = await loadModule(url);
    //return module;
    throw new Error("module loading not tested");
  } else {
    const res = await fetchWithTimeout(url);
    const blob = await res.blob();
    return blob;
  }
};

function infer_asset_type(url) {
  const ext = url.split('?')[0].split('.').pop().toLowerCase();
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'image';
  if (ext === 'js') return 'module';
  if (ext === 'json') return 'json';
  return 'blob';
}

async function fetchWithTimeout(url, { timeout = 8000 } = {}) {
  const signal = AbortSignal.timeout(timeout);
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response;
}

// export async function loadAudioBuffer(url, options) {
//   const response = await fetchWithTimeout(url, options);
//   const arrayBuffer = await response.arrayBuffer();
//   return audioCtx.decodeAudioData(arrayBuffer);
// }

export async function loadImage(url) {
  const response = await fetchWithTimeout(url);
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = objectUrl;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// export async function loadModule(url, options = {}) {
//   const { timeout = 8000, signal } = options;
//   if (signal?.aborted) {
//     throw signal.reason ?? new DOMException('The operation was aborted.', 'AbortError');
//   }
//   let timerId;
//   let onAbort;
//   const abortOrTimeout = new Promise((_, reject) => {
//     timerId = setTimeout(() => {
//       reject(new DOMException(`Module load timed out after ${timeout}ms: ${url}`, 'TimeoutError'));
//     }, timeout);
//     if (signal) {
//       onAbort = () => {
//         reject(signal.reason ?? new DOMException('The operation was aborted.', 'AbortError'));
//       };
//       signal.addEventListener('abort', onAbort, { once: true });
//     }
//   });
//   try {
//     return await Promise.race([import(url), abortOrTimeout]);
//   } finally {
//     clearTimeout(timerId);
//     if (signal && onAbort) {
//       signal.removeEventListener('abort', onAbort);
//     }
//   }
// }
