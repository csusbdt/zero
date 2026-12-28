// modules/state.js

/////////////////////////////////////////////////////////////////////////////////
//
// app state
//
/////////////////////////////////////////////////////////////////////////////////

const APP = "zero";
let state = null;

const initial_state = {
  version: '0'
};

function save_state() {
  localStorage.setItem(APP, JSON.stringify(state));
}

if (localStorage.getItem(APP) === null) {
  state = structuredClone(initial_state);
  save_state();		
} else {
  state = JSON.parse(localStorage.getItem(APP));
  if (state.version !== initial_state.version) {
    state = structuredClone(initial_state);
    save_state();		
    location.replace(window.location.origin + "/" + APP + "/" + window.location.search); 
  }
}

export function app_get(key, default_value) {
  if (!(key in state)) { 
    state[key] = default_value; 
    save_state(); 
  }
  return state[key];
}

export function app_set(key, value = true) {
  state[key] = value;
  save_state();
  return value;
}


/////////////////////////////////////////////////////////////////////////////////
//
// page state
//
/////////////////////////////////////////////////////////////////////////////////

export function get(key, default_value) {
  const page = window.location.pathname;
  if (!(page in state)) { 
    state[page] = {};
    state[page][key] = default_value;
    save_state(); 
  } else if (!(key in state[page])) {
    state[page][key] = default_value;
    save_state();
  }
  return state[page][key];
}

export function set(key, value = true) {
	const page = window.location.pathname;
	if (!(page in state)) state[page] = {};	
	state[page][key] = value;
	save_state();
  return value;
}
