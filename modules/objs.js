// objs.js

import { Img } from "../main.js";

export class Obj {
  #image;
  #f;
  constructor(image = null, f = null) {
    this.#image = image;
    this.#f = f;
  }
  draw() { this.#image?.draw(); }
  hit(p) { 
    if (this.#image?.hit(p)) {
      this.#f?.();
      return true;
    } else {
      return false;
    }
  }
}

export class Neg {
  #image;
  #f;
  constructor(image = null, f = null) {
    this.#image = image;
    this.#f = f;
  }
  draw() { this.#image?.draw(); }
  hit(p) { 
    if (this.#image?.hit(p)) {
      return false;
    } else {
      this.#f?.();
      return true;
    }
  }
}

export class Next {
  #objs;
  #f;
  #index;
  constructor(objs, f = null) {
    this.#objs = objs;
    this.#f = f;
    this.#index = 0;
  }
  // get index() { return this.#index; }
  // set index(value) { this.#index = value; }
  draw() {
    this.#objs[this.#index].draw();
  }
  hit(p) {
    if (this.#objs[this.#index].hit(p)) {
      if (++this.#index === this.#objs.length) this.#index = 0;
      this.#f?.();
      return true;
    } else return false;
  }
}

export class Seq {
  #objs;
  #f;
  #index;
  constructor(objs, f = null) {
    this.#objs = objs;
    this.#f = f;
    this.#index = 0;
  }
  get index() { return this.#index; }
  set index(value) { this.#index = value; }
  next() { 
    if (++this.#index === this.#objs.length) {
      this.#index = 0;
    }
  }
  prev() { 
    if (--this.#index < 0) {
      this.#index = this.#objs.length - 1;
    }
  }
  draw() { 
    this.#objs[this.#index].draw(); 
  }
  hit(p) {
    if (this.#objs[this.#index].hit(p)) {
      this.#f?.();
      return true;
    }
    return false;
  }
}

export class Union {
  #objs;
  #f;
  constructor(objs, f = null) {
    this.#objs = objs;
    this.#f = f;
  }
  draw() { 
    this.#objs.forEach(obj => obj.draw()); 
  }
  hit(p) {
    if (this.#objs.some(obj => obj.hit(p))) {
      this.f?.();
      return true;
    }
    return false;
  }
}


export class CircularHitSequence {
  #obj_fn_pairs;
  #index;
  constructor(obj_fn_pairs) {
    if (!Array.isArray(obj_fn_pairs)) obj_fn_pairs = [ obj_fn_pairs ];
    this.#obj_fn_pairs = obj_fn_pairs;
    this.#index = 0;
  }
  get index() { return this.#index; }
  set index(value) { this.#index = value; }
  advance() {
    if (++this.#index === this.#obj_fn_pairs.length) {
      this.#index = 0;
    }
  }
  update(dt) {
    const o = this.#obj_fn_pairs[this.#index].o;
    return o?.update(dt);
  }
  draw() {
    const o = this.#obj_fn_pairs[this.#index].o;
    o?.draw(); 
  }
  hit(p) { // if !o then accept all user input as a hit to activate f
    const o = this.#obj_fn_pairs[this.#index].o;
    const f = this.#obj_fn_pairs[this.#index].f;
    if (!o || o.hit(p)) {
      f?.();
      this.advance();
      return true;
    }
    return false;
  }
}

export class HitComposite{
  #obj_fn_pairs;
  constructor(obj_fn_pairs) {
    if (!Array.isArray(obj_fn_pairs)) obj_fn_pairs = [ obj_fn_pairs ];
    this.#obj_fn_pairs = obj_fn_pairs;
  }
  update(dt) {
    let dirty = false;
    this.#obj_fn_pairs.forEach(obj_fn_pair => {
      const o = obj_fn_pair.o;
      if (o.update) {
        dirty ||= o.update(dt);
      }
    });
    return dirty;
  }
  draw() {
    this.#obj_fn_pairs.forEach(obj_fn_pair => {
      const o = obj_fn_pair.o;
      o?.draw();
    });
  }
  hit(p) {
    return this.#obj_fn_pairs.some(obj_fn_pair => {
      const o = obj_fn_pair.o;
      const f = obj_fn_pair.f;
      if (!o || o.hit(p)) {
        f?.(p);
        return true;
      }
    });
  }
}

export class HitOption {
  #off_on_tuples;
  #index;
  constructor(off_on_tuples, index = 0) {
    this.#off_on_tuples = off_on_tuples;
    this.#index = index;
  }
  get index() { return this.#index; }
  set index(value) { this.#index = value; }
  get max_index() { return this.#off_on_tuples.length - 1; }
  draw() {
    this.#off_on_tuples.forEach((tuple, i) => {
      if (i !== this.#index) tuple.off.draw();
    })
    this.#off_on_tuples[this.#index].on.draw();
  }
  hit(p) { 
    for (let i = 0; i < this.#off_on_tuples.length; ++i) {
      if (i === this.#index) continue;
      const tuple = this.#off_on_tuples[i];
      if (tuple.off.hit(p)) {
        tuple.f?.();
        this.#index = i;
        return true;
      }
    }
    return false;
  }
}


/////////////////////////////////////////////////////////////////////////////////
//
// depricated
//
////////////////////////////////////////////////////////////////////////////////

// // The following implementation of Composite supports objs 
// // with update methods and has been tested.
// export class Composite {
//   #objs  = [];
//   constructor(...objs) {
//     this.#objs = objs;
//   }
//   update(dt) {
//     let dirty = false;
//     this.#objs.forEach(obj => {
//       if (obj.update) {
//         dirty ||= obj.update(dt);
//       }
//     });
//     return dirty;
//   }
//   draw() {
//     this.#objs.forEach(obj => obj?.draw());
//   }
//   hit(e) {
//     return this.#objs.some(obj => {
//       if (!obj.hit) return false;
//       return obj.hit(e);
//     });
//   }
// }

// // The following implementation of Loop does not support
// // objs with update methods.
// export class Loop {
//   #objs;
//   #spf;
//   #playing;
//   #index = 0;
//   #elapsed = 0;
//   constructor({ spf: spf = 1/8, playing: playing = true }, ...objs) {
//     this.#objs = objs;
//     this.#spf = spf;
//     this.#playing = playing;
//   }
//   get spf() { return this.#spf; }
//   set spf(value) { this.#spf = value; }
//   get playing() { return this.#playing; }
//   set playing(value) { this.#playing = value; }
//   start() {
//     if (this.#playing) return;
//     this.#playing = true;
//     this.#index = 0;
//   }
//   stop() {
//     if (!this.#playing) return;
//     this.#playing = false;
//     this.#index = 0;
//     this.#elapsed = 0;
//   }
//   pause() {
//     if (!this.#playing) return;
//     this.#playing = false;
//   }
//   resume() {
//     if (this.#playing) return;
//     this.#playing = true;
//   }
//   update(dt) {
//     if (!this.#playing) return;
//     this.#elapsed += dt;
//     if (this.#elapsed < this.#spf) return false;
//     this.#elapsed %= this.#spf;
//     if (++this.#index === this.#objs.length) this.#index = 0;
//     return true;
//   }
//   draw() {
//     this.#objs[this.#index].draw();
//   }
// }

// // The following implementation of Sequence does not support
// // objs with update methods.
// export class Sequence {
//   #objs = [];
//   #onEnd = null;
//   #index = 0;
//   #elapsed = 0;
//   #spf = 1/8;
//   #playing = false;
//   constructor({ objs: objs = [], onEnd: onEnd, spf: spf = 1/8 }) {
//     this.#objs = objs;
//     this.#onEnd = onEnd;
//     this.#spf = spf;
//   }
//   get spf() { return this.#spf; }
//   set spf(value) { this.#spf = value; }
//   get onEnd() { return this.#onEnd; }
//   set onEnd(value) { this.#onEnd = value; }
//   get playing() { return this.#playing; }

//   update(dt) {
//     if (!this.#playing) return false;
//     this.#elapsed += dt;
//     if (this.#elapsed < this.#spf) return false;
//     this.#elapsed %= this.#spf;
//     if (++this.#index === this.#objs.length) {
//       this.#index = 0;
//       this.#playing = false;
//       this.#onEnd?.();
//     }
//     return true;
//   }
//   draw() {
//     this.#objs[this.#index].draw();
//   }
//   play() {
//     if (this.#playing) return;
//     this.#index = 0;
//     this.#playing = true;
//   }
// }

// // The following implementation of Button supports objs 
// // with update methods but I didn't test it.
// export class Button {
//   #pairs;
//   #index;
//   constructor(pairs) {
//     if (!Array.isArray(pairs)) pairs = [ pairs ];
//     this.#pairs = pairs;
//     this.#index = 0;
//   }
//   get index() { return this.#index; }
//   set index(value) { this.#index = value; }
//   advance() {
//     if (++this.#index === this.#pairs.length) {
//       this.#index = 0;
//     }
//   }
//   update(dt) {
//     const o = this.#pairs[this.#index].o;
//     return o?.update(dt);
//   }
//   draw() {
//     const o = this.#pairs[this.#index].o;
//     o?.draw(); 
//   }
//   hit(e) {
//     const o = this.#pairs[this.#index].o;
//     if (o?.hit(e)) {
//       const f = this.#pairs[this.#index].f;
//       f?.();
//       this.advance();
//       return true;
//     }
//     return false;
//   }
// }

// // The following implementation of Option supports objs 
// // with update methods but I didn't test it.
// export class Option {
//   #i_ons;
//   #i_offs;
//   #index;
//   constructor(i_ons, i_offs = null, index = 0) {
//     this.#i_ons  = i_ons;
//     this.#i_offs = i_offs;
//     this.#index  = index;
//   }
//   get index() { return this.#index; }
//   set index(value) { this.#index = value; }
//   get max_index() { return this.#i_ons.length - 1; }
//   draw() {
//     if (this.#i_offs) {
//       this.#i_offs.forEach((i_off, index) => index === this.#index || i_off.draw());
//     }
//     this.#i_ons[this.#index].draw();
//   }
//   hit(e) { 
//     return this.#i_ons.some((i_on, index) => {
//       if (i_on.hit(e)) {
//         //if (index === this.#index) return false;
//         this.#index = index;
//         return true;
//       }
//     });
//   }
// }

