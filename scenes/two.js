// index.js

import { app_get, app_set } from "./modules/state.js";
import { fill_canvas, set_input, play_bop, play_thud, load_images } from "./main.js";
import { Obj, Sequence, Union } from "./modules/objs.js";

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

const nothing = new Obj(null, () => { 
  play_bop(); 
  main.next(); 
});

const zero = new Obj(i_zero, () => { 
  play_bop(); 
  main.next(); 
});

const one = (() => {
  const zero = new Obj(i_zero, () => {
    main.prev(); 
    play_bop();
  });  
  const one = new Sequence([
    new Obj(i_one_off, () => { play_bop(); one.next(); }),
    new Obj(i_one_on,  () => { play_bop(); one.next(); })
  ]);
  return new Union([zero, one]);
})();

const two = (() => {
  const zero = new Obj(i_zero, () => {
    main.prev(); 
    play_bop();
  });
  const one = new Sequence([
    new Obj(i_one_off, () => { play_bop(); one.next(); }),
    new Obj(i_one_on,  () => { play_bop(); one.next(); })
  ]);
  const two = new Sequence([
    new Obj(i_two_off, () => { play_bop(); two.next(); }),
    new Obj(i_two_on,  () => { play_bop(); two.next(); })
  ]);
  return new Union([zero, one, two]);
})();

const main = new Sequence([ nothing, zero, one, two ]);

function input(p) {
  if (main.hit(p)) {
    fill_canvas();
    main.draw();
  } else {
    play_thud();
  }
};

fill_canvas();
set_input(input);
