// scenes/zero.js

import { get, set } from "../modules/state.js";
import { fill_canvas, draw, set_input, play_bop } from "../main.js";
import { draw_scene_sector } from "../index.js";

export function start_zero() {
  draw(i_zero);
  draw_scene_sector();
  set_input(input);
}

function input(x, y) {
  play_bop();
}
