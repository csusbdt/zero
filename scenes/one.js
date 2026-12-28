// ./scenes/zero.js

import { get, set } from "../modules/state.js";
import { fill_canvas, draw, set_input, play_bop } from "../main.js";

export function start_zero() {
  draw(i_zero);
  set_input(input);
}

function input(x, y) {
  play_bop();
}

async function load_image(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${resource}`);
  }
  const blob = await response.blob();
  const object_url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = object_url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(object_url);
  }
}

const i_zero = await load_image("./images/zero.png");

