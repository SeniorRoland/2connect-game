export const G = {};

export const cv = document.querySelector("#hud"),
  c = cv.getContext("2d"),
  ui = document.querySelector("aside"),
  pick = (a) => a[Math.floor(Math.random() * a.length)],
  types = [
    [1, 1],
    [1, 4],
    [2, 6],
    [4, 6],
  ],
  sizes = [2, 4, 8],
  splitterTypes = ["PLC", "FBT"],
  boxTypes = ["Kötődoboz"],
  $ = (id) => document.getElementById(id);
G.g = undefined;
// Halad-e a település élete (forgalom, járókelők): játékban és a bevezetőben.
export const worldRuns = () => G.view == "play" || G.view == "intro";
G.sel = undefined;
G.view = undefined;
G.start = undefined;
G.live = undefined;
G.active = undefined;
G.rot = 0;
G.z = 1;
G.dx = 0;
G.dy = 0;
export let S;
G.W = undefined;
G.H = undefined;
export let hits;
export let drag;
