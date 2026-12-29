// index.js

import { app_get, app_set } from "./modules/state.js";
import { audio, fill_canvas, set_input, play_bop, play_thud, play_sound, load_assets } from "./main.js";
import { Obj, Seq, Next, Union } from "./modules/objs.js";
import { StreamingMp3Player } from "./modules/music.js";

const [
  ab_money_drop, ab_potion, ab_shunk,
  i_zero,
  i_one_off, i_one_on, i_one_off_0, i_one_on_0, i_one_off_1, i_one_off_2,
  i_two_off, i_two_on,
  i_three_off, i_three_on,
  i_dot_off, i_dot_on
] = await load_assets([
  "./sounds/MoneyDropping.wav",
  "./sounds/Potion.wav",
  "./sounds/shunk.wav",
  "./images/zero.png",
  "./images/one_off.png",
  "./images/one_on.png",
  "./images/one_off_0.png",
  "./images/one_on_0.png",
  "./images/one_off_1.png",
  "./images/one_off_2.png",
  "./images/two_off.png",
  "./images/two_on.png",
  "./images/three_off.png",
  "./images/three_on.png",
  "./images/dot_off.png",
  "./images/dot_on.png"
]);

function play_money_drop() {
  play_sound(ab_money_drop);
}

function play_potion() {
  play_sound(ab_potion);
}

function play_shunk() {
  play_sound(ab_shunk);
}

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
  const sounds = new Union([
    new Obj(i_one_off_0, play_money_drop), 
    new Obj(i_one_off_1, play_potion),
    new Obj(i_one_off_2, play_shunk) 
  ]);
  const music = new StreamingMp3Player(audio, {
    url: "./music/baglama_recording.mp3",
    onEnded: () => { 
      start_button.index = 0; 
      update_canvas(); 
    } 
  });
  const start_button = new Seq([
    new Obj(i_one_off_0, () => { music.play(); start_button.next(); }),
    new Obj(i_one_on_0, () => { music.pause(); start_button.next(); })
  ]);
  const music_player = new Union([
    start_button
  ]);
  const one = new Seq([
    new Union([
      new Obj(i_one_off, () => { play_bop(); one.next(); }),
      sounds
    ]),    
    new Union([
      new Obj(i_one_on, () => { play_bop(); one.next(); }),
      music_player
    ])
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

const scene_3 = (() => {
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
  const three = new Next([
    new Obj(i_three_off, () => { play_bop(); }),
    new Obj(i_three_on,  () => { play_bop(); })
  ]);
  return new Union([zero, one, two, three]);
})();

const scene = new Seq([ scene_0, scene_1, scene_2, scene_3 ]);

function input(p) {
  if (scene.hit(p)) {
    update_canvas();
  } else {
    play_thud();
  }
}

function update_canvas() {
  fill_canvas();
  scene.draw();
}

set_input(input);
update_canvas();