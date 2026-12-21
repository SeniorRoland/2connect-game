// Csillagos égbolt a valós helyi idő szerint: a fényesebb csillagok és a
// jól ismert csillagképek (Göncölszekér, Kis Göncöl a Sarkcsillaggal,
// Kassziopeia, Orion, Hattyú, Oroszlán, Ikrek …) valódi égi koordinátákkal,
// a magyarországi szélességről látott állásban, halvány összekötő vonalakkal,
// és determinisztikus, halvány háttércsillagok. Szürkülettől látszanak, FPS
// nézetben (izometrikusan a kamera a talajra néz). A számolás mellékhatás
// nélküli; a három-objektumok a setupStars-ban jönnek létre.
import * as THREE from "three";
import { G } from "./state.js";
import { LAT, LON, clockNow } from "./daytime.js";

const DEG = Math.PI / 180;
// [név, rektaszcenzió (óra), deklináció (fok), fényesség (magnitúdó)]
// és a vonalak a csillagkép csillagainak sorszámával.
export const CONSTELLATIONS = [
  {
    name: "Göncölszekér",
    stars: [
      ["Dubhe", 11.062, 61.75, 1.8],
      ["Merak", 11.031, 56.38, 2.4],
      ["Phecda", 11.897, 53.69, 2.4],
      ["Megrez", 12.257, 57.03, 3.3],
      ["Alioth", 12.9, 55.96, 1.8],
      ["Mizar", 13.399, 54.93, 2.2],
      ["Alkaid", 13.792, 49.31, 1.9],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
  {
    name: "Kis Göncöl",
    stars: [
      ["Sarkcsillag", 2.53, 89.26, 2.0],
      ["Yildun", 17.537, 86.59, 4.4],
      ["ε UMi", 16.766, 82.04, 4.2],
      ["ζ UMi", 15.734, 77.79, 4.3],
      ["η UMi", 16.292, 75.76, 5.0],
      ["Pherkad", 15.345, 71.83, 3.0],
      ["Kochab", 14.845, 74.16, 2.1],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 3],
    ],
  },
  {
    name: "Kassziopeia",
    stars: [
      ["Caph", 0.153, 59.15, 2.3],
      ["Schedar", 0.675, 56.54, 2.2],
      ["γ Cas", 0.945, 60.72, 2.5],
      ["Ruchbah", 1.43, 60.24, 2.7],
      ["Segin", 1.907, 63.67, 3.4],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  {
    name: "Orion",
    stars: [
      ["Betelgeuze", 5.919, 7.41, 0.5],
      ["Bellatrix", 5.419, 6.35, 1.6],
      ["Alnitak", 5.679, -1.94, 1.8],
      ["Alnilam", 5.604, -1.2, 1.7],
      ["Mintaka", 5.533, -0.3, 2.2],
      ["Saiph", 5.796, -9.67, 2.1],
      ["Rigel", 5.242, -8.2, 0.1],
      ["Meissa", 5.585, 9.93, 3.4],
    ],
    lines: [
      [7, 0],
      [7, 1],
      [0, 2],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [4, 6],
    ],
  },
  {
    name: "Hattyú",
    stars: [
      ["Deneb", 20.69, 45.28, 1.3],
      ["Sadr", 20.37, 40.26, 2.2],
      ["Gienah", 20.77, 33.97, 2.5],
      ["δ Cyg", 19.75, 45.13, 2.9],
      ["Albireo", 19.512, 27.96, 3.1],
    ],
    lines: [
      [0, 1],
      [1, 4],
      [2, 1],
      [1, 3],
    ],
  },
  {
    name: "Oroszlán",
    stars: [
      ["Regulus", 10.14, 11.97, 1.4],
      ["η Leo", 10.122, 16.76, 3.5],
      ["Algieba", 10.333, 19.84, 2.0],
      ["Adhafera", 10.278, 23.42, 3.4],
      ["Ras Elased", 9.764, 23.77, 3.0],
      ["Zosma", 11.235, 20.52, 2.6],
      ["Denebola", 11.818, 14.57, 2.1],
      ["Chertan", 11.237, 15.43, 3.3],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [2, 5],
      [5, 6],
      [6, 7],
      [7, 0],
    ],
  },
  {
    name: "Ikrek",
    stars: [
      ["Castor", 7.577, 31.89, 1.6],
      ["Pollux", 7.755, 28.03, 1.1],
    ],
    lines: [[0, 1]],
  },
  {
    name: "Nyári háromszög",
    stars: [
      ["Vega", 18.616, 38.78, 0.0],
      ["Deneb", 20.69, 45.28, 1.3],
      ["Altair", 19.846, 8.87, 0.8],
    ],
    lines: [],
  },
  {
    name: "Fényes csillagok",
    stars: [
      ["Szíriusz", 6.752, -16.72, -1.5],
      ["Capella", 5.278, 46.0, 0.1],
      ["Arcturus", 14.261, 19.18, -0.05],
      ["Spica", 13.42, -11.16, 1.0],
      ["Procyon", 7.655, 5.22, 0.4],
      ["Antares", 16.49, -26.43, 1.0],
      ["Aldebaran", 4.599, 16.51, 0.9],
      ["Fiastyúk", 3.791, 24.11, 2.9],
    ],
    lines: [],
  },
];
// Halvány háttércsillagok (determinisztikus, egyenletesen az égen).
export function backgroundStars(n = 420) {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => [
    "",
    rnd() * 24,
    Math.asin(rnd() * 2 - 1) / DEG,
    3.6 + rnd() * 2.2,
  ]);
}
// Helyi csillagidő fokban (GMST a J2000-től + földrajzi hosszúság).
export function siderealDeg(d = clockNow()) {
  const days = (d.getTime() - Date.UTC(2000, 0, 1, 12)) / 864e5,
    gmst = 280.46061837 + 360.98564736629 * days;
  return (((gmst + LON) % 360) + 360) % 360;
}
// A csillag iránya a helyi égen (three koordinátában: x kelet, y észak,
// z fel; egységvektor).
export function starDirection(ra, dec, d = clockNow(), lst = siderealDeg(d)) {
  const H = (lst - ra * 15) * DEG,
    de = dec * DEG;
  return {
    x: -Math.cos(de) * Math.sin(H),
    y:
      Math.sin(de) * Math.cos(LAT) - Math.cos(de) * Math.cos(H) * Math.sin(LAT),
    z:
      Math.sin(de) * Math.sin(LAT) + Math.cos(de) * Math.cos(H) * Math.cos(LAT),
  };
}
// A csillagok láthatósága a napszakból (0 nappal, 1 sötétben).
export const starAlpha = (daylight) =>
  1 - Math.max(0, Math.min(1, daylight / 0.35));

// Hullócsillag: ciklusonként (METEOR_PERIOD) egy, a ciklus véletlen pontján
// (így 1–3 percenként), METEOR_LIFE másodpercig húz át lefelé az égen.
// Determinisztikus; {head, tail: egységvektor (z fel), fade 0…1} vagy null.
export const METEOR_PERIOD = 120,
  METEOR_LIFE = 1;
const mrand = (c, k) => {
  const s = Math.sin(c * 91.345 + k * 47.853 + 1.7) * 24634.6345;
  return s - Math.floor(s);
};
const skyDir = (az, alt) => ({
  x: Math.cos(alt) * Math.cos(az),
  y: Math.cos(alt) * Math.sin(az),
  z: Math.sin(alt),
});
export function meteorAt(t, dark) {
  if (dark < 0.3) return null;
  const c = Math.floor(t / METEOR_PERIOD),
    f = (t - c * METEOR_PERIOD - 100 * mrand(c, 0)) / METEOR_LIFE;
  if (f < 0 || f >= 1) return null;
  const az = mrand(c, 1) * 2 * Math.PI,
    alt = (40 + 25 * mrand(c, 2)) * DEG,
    turn = (mrand(c, 3) < 0.5 ? -14 : 14) * DEG,
    at = (g) => skyDir(az + turn * g, alt - 16 * DEG * g);
  return {
    head: at(f),
    tail: at(Math.max(0, f - 0.3)),
    fade: Math.sin(Math.PI * f),
  };
}

// ---- Rajz ----
const R = 45; // a kamera körüli égbolt sugara (az FPS-kamera távolsága 60)
const GROUPS = [
  { max: 1.5, size: 3.4 },
  { max: 3, size: 2.4 },
  { max: 99, size: 1.5 },
];
let root = null,
  groups = [],
  lines = null,
  meteor = null,
  lastMinute = null;
const catalog = () => [
  ...CONSTELLATIONS.flatMap((c) => c.stars),
  ...backgroundStars(),
];
export function setupStars(scene) {
  root = new THREE.Group();
  root.visible = false;
  root.renderOrder = -1;
  groups = GROUPS.map((g) => {
    const p = new THREE.Points(
      new THREE.BufferGeometry(),
      new THREE.PointsMaterial({
        size: g.size,
        sizeAttenuation: false,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    p.frustumCulled = false;
    root.add(p);
    return p;
  });
  lines = new THREE.LineSegments(
    new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({
      color: 0x8fb4ff,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  lines.frustumCulled = false;
  root.add(lines);
  // hullócsillag: két pontú vonal, a feje fehér, a csóvája elsötétül (additív)
  const mg = new THREE.BufferGeometry();
  mg.setAttribute("position", new THREE.Float32BufferAttribute(6, 3));
  mg.setAttribute(
    "color",
    new THREE.Float32BufferAttribute([1, 1, 0.95, 0, 0, 0], 3),
  );
  meteor = new THREE.Line(
    mg,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  meteor.frustumCulled = false;
  meteor.visible = false;
  root.add(meteor);
  scene.add(root);
}
// A csillagok helyzete (percenként újraszámolva); a horizont alatti kimarad.
function place(d) {
  const lst = siderealDeg(d),
    at = (ra, dec) => starDirection(ra, dec, d, lst),
    stars = catalog();
  GROUPS.forEach((g, k) => {
    const pos = [],
      col = [];
    const min = k ? GROUPS[k - 1].max : -9;
    for (const [, ra, dec, mag] of stars) {
      if (mag < min || mag >= g.max) continue;
      const v = at(ra, dec);
      if (v.z < 0.01) continue;
      // a halványabb csillag sötétebb; enyhe kékes és sárgás árnyalat
      const b = Math.max(0.35, Math.min(1, 1.15 - mag * 0.16)),
        warm = (Math.round(ra * 7) % 3) / 20;
      pos.push(v.x * R, v.y * R, v.z * R);
      col.push(b, b * (1 - warm / 2), b * (1 - warm));
    }
    const geo = groups[k].geometry;
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  });
  const seg = [];
  for (const c of CONSTELLATIONS)
    for (const [i, j] of c.lines) {
      const a = at(c.stars[i][1], c.stars[i][2]),
        b = at(c.stars[j][1], c.stars[j][2]);
      if (a.z < 0.01 || b.z < 0.01) continue;
      seg.push(a.x * R, a.y * R, a.z * R, b.x * R, b.y * R, b.z * R);
    }
  lines.geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(seg, 3),
  );
}
// Képkockánként: a kamera körül, a napszak szerinti áttetszőséggel, csak
// FPS-ben (izometrikusan az ég nem látszik).
export function updateStars(camera, fpsView, daylight, d = clockNow()) {
  if (!root) return;
  const alpha = starAlpha(daylight);
  root.visible = fpsView && alpha > 0.01;
  if (!root.visible) return;
  const minute = Math.floor(d.getTime() / 60000);
  if (minute !== lastMinute) {
    lastMinute = minute;
    place(d);
  }
  root.position.copy(camera.position);
  for (const p of groups) p.material.opacity = alpha;
  lines.material.opacity = alpha * 0.22;
  const m = meteorAt(performance.now() / 1000, alpha);
  meteor.visible = !!m;
  if (m) {
    const pos = meteor.geometry.attributes.position;
    pos.setXYZ(0, m.head.x * R, m.head.y * R, m.head.z * R);
    pos.setXYZ(1, m.tail.x * R, m.tail.y * R, m.tail.z * R);
    pos.needsUpdate = true;
    meteor.material.opacity = alpha * m.fade;
  }
}
