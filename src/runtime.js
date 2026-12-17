const renderer = new THREE.WebGLRenderer({
    canvas: $("world"),
    antialias: true,
  }),
  world3 = new THREE.Scene(),
  fps = new THREE.PerspectiveCamera(73, 1, 0.014, 60),
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshLambertMaterial(),
    16000,
  ),
  obj = new THREE.Object3D(),
  paint = new THREE.Color(),
  sun = new THREE.DirectionalLight(0xfff3dd, 2.1);
mesh.frustumCulled = false;
sun.position.set(-4, 6, 9);
world3.background = new THREE.Color(0x9bd6f5);
world3.add(mesh, sun, new THREE.HemisphereLight(0xf3faff, 0xffefd9, 1.95));
let pitch = 0.075;

let keys = {},
  doorOpen = false,
  wheelTurn = 0,
  wheelSpin = 0,
  vehicleSpeed = 0,
  verts = [],
  mode = 2,
  ride = false,
  hand = "",
  me,
  van,
  angle = 0,
  project,
  near,
  notice = "",
  until = 0,
  phase = 0,
  chosen = "",
  last = 0;
const { sin, cos, hypot } = Math,
  dist = (a, b) => hypot(a.x - b.x, a.y - b.y),
  btn = (s, f) => '<button onclick="' + f + '">' + s + "</button>";
function save() {
  try {
    localStorage.field3 = JSON.stringify({
      g,
      me,
      van,
      angle,
      hand,
      start,
      mode,
    });
  } catch {}
}
function init() {
  mode = 2;
  doorOpen = false;
  wheelTurn = 0;
  wheelSpin = 0;
  vehicleSpeed = 0;
  turn = 0;
  me = { x: -4.38, y: 0.12 };
  van = { x: -4.35, y: -0.39, a: 0 };
  angle = 0;
  hand = "";
  ride = false;
  hide();
  trace();
  save();
}
function hide() {
  ui.hidden = true;
  view = "play";
  chosen = "";
  keys = {};
}
function say(s) {
  notice = s;
  until = performance.now() + 3200;
}
let turn = 0,
  scale = 2.05,
  cursor = 0;
