import * as THREE from "three";
import { $ } from "./state.js";

// A WebGL-renderer csak indításkor jön létre (main.js), így a többi modul Node-ban is importálható.
export let renderer;
export function startRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas: $("world"), antialias: true });
}
