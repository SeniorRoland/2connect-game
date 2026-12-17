onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (e.ctrlKey && k == "z" && view == "tray") {
    e.preventDefault();
    trayUndo(node(sel));
    return;
  }
  if (k == "escape") {
    release();
    hide();
    return;
  }
  if (e.repeat || !ui.hidden) return;
  if (k == "m") {
    view = view == "map" ? "play" : "map";
    keys = {};
    return;
  }
  if (view != "play") return;
  keys[k] = true;
  if (k == "v") mode = mode == 1 ? 2 : 1;

  if (k.startsWith("arrow")) e.preventDefault();
  if (mode == 2 && k == "arrowright") turn++;
  if (mode == 2 && k == "arrowleft") turn--;
  if (k == "h") menu();
  if (k == "i" && !ride) showCarried();
  if (k == "x") start = null;
  if (k == "e") act();
  if (k == "t" && !ride && near?.box) {
    sel = near.id;
    chosen = "";
    tray();
  }
  if (k == "b" && !ride && !start) openCargo();
  if (k == "f" && !start && (ride || dist(me, van) < 0.88)) {
    ride = !ride;
    if (ride) {
      doorOpen = false;
      angle = van.a;
      me = { x: van.x, y: van.y };
    } else {
      me.x -= sin(angle) * 0.42;
      me.y += cos(angle) * 0.42;
    }
  }
  save();
};
onkeyup = (e) => delete keys[e.key.toLowerCase()];
onblur = () => (keys = {});
