// index.js

import { app_get, app_set } from "./modules/state.js";
import { fill_canvas, set_input, play_bop, play_thud, load_images } from "./main.js";
import { Obj, Seq, Next, Union } from "./modules/objs.js";

const [
  i_zero,
  i_one_off, i_one_on,
  i_two_off, i_two_on,
  i_three_off, i_three_on,
  i_dot_off, i_dot_on
] = await load_images([
  "./images/zero.png",
  "./images/one_off.png",
  "./images/one_on.png",
  "./images/two_off.png",
  "./images/two_on.png",
  "./images/three_off.png",
  "./images/three_on.png",
  "./images/dot_off.png",
  "./images/dot_on.png"
]);

const scene_0 = (() => {
  return new Obj(i_zero, () => {
    play_bop();
    scene.next();
  });
})();

const scene_1 = (() => {
  const zero = new Obj(i_zero, () => {
    play_bop();
    scene.next();
  });
  const one = new Next([
    new Obj(i_one_off, () => { play_bop(); }),
    new Obj(i_one_on,  () => { play_bop(); })
  ]);
  return new Union([zero, one]);
})();

const scene_2 = (() => {
  const zero = new Obj(i_zero, () => {
    play_bop();
    scene.next(); 
  });
  const one = new Next([
    new Obj(i_one_off, () => { play_bop(); }),
    new Obj(i_one_on,  () => { play_bop(); })
  ]);
  const two = new Next([
    new Obj(i_two_off, () => { play_bop(); }),
    new Obj(i_two_on,  () => { play_bop(); })
  ]);
  return new Union([zero, one, two]);
})();

const scene = new Seq([scene_0, scene_1, scene_2]);

function input(p) {
  if (scene.hit(p)) {
    fill_canvas();
    scene.draw();
  } else {
    play_thud();
  }
}

//fill_canvas();
scene.draw();
set_input(input);
