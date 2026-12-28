const canvas = document.createElement('canvas');
canvas.width         = 1920;
canvas.height        = 1080;
export const canvas_context = canvas.getContext('2d', { alpha: false });
const bg_color       = "#FAF9F6";

Object.assign(document.body.style, {
  margin          : 0            ,
  padding         : 0            ,
  backgroundColor : bg_color     ,  
  display         : "flex"       ,
  justifyContent  : "center"     ,
  alignItems      : "center"     ,
  height          : "100dvh"     ,
  width           : "100vw"      ,
  overflow        : "hidden"     ,
  boxSizing       : "border-box"
});
  
Object.assign(canvas.style, {
  padding         : 0            ,
  margin          : 0            ,
  maxWidth        : "100%"       ,
  maxHeight       : "100dvh"     ,
  touchAction: "none"            ,
  webkitUserSelect: "none"       ,
  userSelect: "none"             ,
  webkitTouchCallout: "none"
});

export function fill_canvas(color = bg_color) {
  canvas_context.fillStyle = color;
  canvas_context.fillRect(0, 0, canvas.width, canvas.height);
};

document.body.appendChild(canvas);
fill_canvas();
