// Az új (townGeometry: 3) település kézzel tervezett, statikus alaprajza.
// Tiszta adat, mellékhatás nélkül: a terep (terrain.js), a település létrehozása
// és a rajzolás innen olvas. A koordináták a talajsíkon (x, y), z felfelé.
//
// Szintek: felső terasz (2) y < −5 kertváros; középső (1) −5 ≤ y < 4 főtér
// (x < 2) és bevásárlóközpont (x ≥ 2); alsó (0) y ≥ 4 lakótelep a központtal.

export const LEVEL_H = 0.54,
  MAP_HALF = 15;

// A telkek alapterülete (kerttel együtt): félméretek a telek saját, `a`-val
// forgatott tengelyei (u, v) mentén; a telek `size` mezője felülírhatja
// (lotSize). Az épületek rajzolt alapterülete a rajzolási irányban (u az út
// felé, lásd town.js lotFacing) a BUILDING_FOOTPRINT. A fák és a fű az
// épületeket és a díszleteket kerüli, a props.test ellenőrzi, hogy a telkek és
// a díszletek egy szinten és az úttól távol állnak.
export const LOT_FOOTPRINT = {
    house: [1.35, 1.35],
    flat: [1.1, 1.3],
    panel: [2.4, 0.72],
  },
  // Családi ház ≈ 1,6 × 1,4, társasház ≈ 2 × 1,5, panelház ≈ 4,6 × 1 (erkéllyel).
  BUILDING_FOOTPRINT = {
    house: [0.82, 0.88],
    flat: [0.92, 1.08],
    panel: [0.72, 2.32],
  },
  // A talajszinten valóban falat jelentő alapterület (lábazattal) a mozgás
  // ütközéséhez: a tetőpárkány, az erkélyek és az előtető fölött a szereplő
  // elfér, így az épület a falai mentén járható körbe. A panelház utcai
  // lépcsőháza külön téglalap (PANEL_STAIRS).
  BUILDING_SOLID = {
    house: [0.73, 0.83],
    flat: [0.77, 1.02],
    panel: [0.5, 2.32],
  },
  // [u közép, u fél, v fél] a panelház rajzolási irányában
  PANEL_STAIRS = [0.54, 0.08, 0.24],
  PROP_FOOTPRINT = {
    church: [0.75, 1.05],
    fountain: [0.62, 0.62],
    bench: [0.28, 0.12],
    mall: [3.6, 1.15],
    parking: [2.3, 1.4],
    car: [0.38, 0.155],
    playground: [1.25, 0.95],
    plaza: [3.6, 1.25],
    // karácsonyi téma (winter.js): fenyő és faházas árus
    xmastree: [0.3, 0.3],
    stall: [0.3, 0.18],
  };
// Karácsonyi téma (decemberben vagy bekapcsolva): a főtéren karácsonyfa a
// szökőkút és a templom között, a tér nyugati felén két faházas árus. A
// pultjuk dél felé, a sugárút felől érkezők felé néz; csak télen szilárdak
// (town.js solidBoxes).
export const WINTER_PROPS = [
  { type: "xmastree", x: -4.2, y: 1.05, a: 0 },
  { type: "stall", x: -8.1, y: 0.95, a: 0, goods: "wine" },
  { type: "stall", x: -7.15, y: 0.95, a: 0, goods: "kurtos" },
];
// A játszótér szilárd tárgyai a díszlet helyi koordinátáiban [u, v, hu, hv]:
// hinta, csúszdatorony a létrával, csúszólap, mérleghinta, homokozó, körhinta,
// két bokor (a rajzuk és a helyük a playground.js-ben).
export const EQUIPMENT = [
  [0.6, -0.35, 0.4, 0.15],
  [-0.735, 0.3, 0.18, 0.145],
  [-0.325, 0.3, 0.24, 0.08],
  [0.4, 0.5, 0.33, 0.055],
  [-0.75, -0.52, 0.27, 0.2],
  [-0.08, -0.36, 0.125, 0.125],
  [1.13, 0.83, 0.08, 0.08],
  [-1.13, 0.83, 0.08, 0.08],
];
// A játszó gyerekek helye (kids.js). MEADOW: a KP melletti rét, a szélén
// körbefutó, lekerekített (r sugarú) ösvénnyel – télen szánkót húzó szülők,
// nyáron biciklisek –, a közepén télen szánkódomb, nyáron labdázók. GARDEN: a
// főtér mögötti fű, télen hógolyózók, nyáron labdázók. Fa egyikre sem kerül
// (town.js treeAllowed).
export const MEADOW = { x: 9.6, y: 12.1, hu: 3.4, hv: 1.8, r: 1.1 },
  // a pont távolsága a rét körösvényének középvonalától
  loopDistance = (px, py) => {
    const u = Math.abs(px - MEADOW.x) - (MEADOW.hu - MEADOW.r),
      v = Math.abs(py - MEADOW.y) - (MEADOW.hv - MEADOW.r);
    return Math.abs(
      Math.hypot(Math.max(u, 0), Math.max(v, 0)) +
        Math.min(Math.max(u, v), 0) -
        MEADOW.r,
    );
  },
  PATH_HALF = 0.11,
  GARDEN = { x: -4.7, y: 3.05, hu: 0.95, hv: 0.5 },
  // A hódomb (csak télen, szilárd): `x`, `y` az alapterület közepe; a csúcsa a
  // nyugati végén van, kelet felé lejt.
  SLED_HILL = { x: 8.9, y: 12.1, a: 0, hu: 1.2, hv: 0.58, h: 0.42 };
export const lotSize = (lot) => lot.size ?? LOT_FOOTPRINT[lot.kind];

// Egy vonallánc sűrítése legfeljebb `step` hosszú szakaszokra.
function dense(points, step = 0.25) {
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1],
      [bx, by] = points[i],
      n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step - 1e-9));
    for (let k = 1; k <= n; k++)
      out.push([
        +(ax + ((bx - ax) * k) / n).toFixed(4),
        +(ay + ((by - ay) * k) / n).toFixed(4),
      ]);
  }
  return out;
}
// Egy vonallánc értéke a másik tengely adott pontjában (lineáris közelítés).
function along(points, t, axis) {
  const u = 1 - axis;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    if ((t - a[axis]) * (t - b[axis]) <= 0 && a[axis] != b[axis])
      return a[u] + ((b[u] - a[u]) * (t - a[axis])) / (b[axis] - a[axis]);
  }
  return (
    t < points[0][axis] == points[0][axis] < points.at(-1)[axis]
      ? points[0]
      : points.at(-1)
  )[u];
}
const yAt = (points, x) => along(points, x, 0),
  xAt = (points, y) => along(points, y, 1);

// Utcák töréspontjai.
// Kertváros: enyhén kanyargó fő utca (U1) és két zsákutca észak felé.
const U1 = [
    [-14.6, -7.9],
    [-9, -8.3],
    [-3.5, -8.0],
    [2, -8.3],
    [8.5, -8.0],
    [14.6, -8.4],
  ],
  W1 = [
    [-9, -8.3],
    [-8.6, -11.2],
    [-9.3, -14.1],
  ],
  E1 = [
    [8.5, -8.0],
    [9.0, -11.0],
    [8.4, -14.1],
  ],
  // Fő észak–déli út: mindkét szinthatáron rámpán megy át.
  MAIN = [
    [2, -14.6],
    [2, 14.6],
  ],
  // Belváros: a főtér előtti sugárút és a nyugati mellékutca.
  AVENUE = [
    [-14.6, -1.4],
    [14.6, -1.4],
  ],
  SIDE = [
    [-10.5, -1.4],
    [-10.5, 3.0],
  ],
  // Lakótelep: két keresztutca.
  L1 = [
    [-14.6, 8],
    [14.6, 8],
  ],
  L2 = [
    [-14.6, 12],
    [2, 12],
  ];

// Kertvárosi telkek (≈ 2,7 × 2,7, nagy kerttel). A fő utca és a pálya északi
// széle közötti tömbökben két sor, az út felőli kerítéssel; a fő utca és a
// támfal közötti keskeny sávban sekélyebb, de szélesebb telkek.
const houses = [
  ...[-12.0, -6.3, -3.28, -0.28, 5.2].map((x) => [x, -10.55]),
  [12.35, -10.62],
  ...[-12.0, -6.3, -0.28, 5.2].map((x) => [x, -13.55]),
  [12.35, -13.62],
].map(([x, y]) => ({ x, y, a: Math.PI / 2, kind: "house" }));
// A sáv telkei a fő utca felé néznek; a lépcső és a rámpa helye szabad marad.
const stripHouses = [-13.2, -10.0, -6.0, -1.45, 4.6, 8.5, 12.4].map((x) => ({
  x,
  y: -6.01,
  a: Math.PI / 2,
  size: [0.98, 1.55],
  kind: "house",
}));

// Belvárosi társasházak a sugárút északi oldalán és a mellékutcánál.
const flats = [
  [-13.4, -3.6, Math.PI / 2],
  [-10.3, -3.6, Math.PI / 2],
  [-6.3, -3.6, Math.PI / 2],
  [-3.4, -3.6, Math.PI / 2],
  [-0.25, -3.6, Math.PI / 2],
  [-12.6, 1.4, 0],
].map(([x, y, a]) => ({ x, y, a, kind: "flat" }));

// Lakótelepi panelházak: hosszú tömbök, a hossztengely az x mentén.
const panels = [
  [-9.5, 6.0],
  [-3.0, 6.0],
  [-9.5, 10.0],
  [-9.5, 13.9],
  [-3.0, 13.9],
].map(([x, y]) => ({ x, y, a: 0, kind: "panel" }));

// Oszlopok a járdán (0,73-ra az út tengelyétől), aknák a csomópontoknál.
const sidewalk = 0.73;
const poles = [
  // Kertváros: a fő utca északi járdája és a zsákutcák.
  ...[-13.4, -10.4, -6.0, -2.8, 0.6, 4.4, 7.2, 10.6, 13.6].map((x) => [
    x,
    yAt(U1, x) - sidewalk,
  ]),
  ...[W1, E1].flatMap((street) =>
    [-11.1, -13.4].map((y) => [xAt(street, y) + sidewalk, y]),
  ),
  [2 + sidewalk, -11.1],
  [2 + sidewalk, -13.4],
  // Belváros: a sugárút déli járdája és a főút.
  ...[-13.2, -9.8, -6.6, -3.6, -0.6, 4.6, 7.6, 10.6, 13.6].map((x) => [
    x,
    -1.4 + sidewalk,
  ]),
  [-10.5 + sidewalk, 2.0],
  // Lakótelep: oszlopsor a központtól a panelházak felé.
  [2 + sidewalk, 12.4],
  [2 + sidewalk, 9.6],
  ...[0.4, -2.2, -5.2, -8.0, -11.0, -13.6].map((x) => [x, 12 - sidewalk]),
  ...[0.4, -2.2, -5.2, -8.0, -11.0, -13.6].map((x) => [x, 8 - sidewalk]),
].map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]);
const pits = [
  [2 - sidewalk, yAt(U1, 2) - sidewalk],
  [xAt(W1, -8.6) - sidewalk, yAt(U1, -9) - sidewalk],
  [xAt(E1, -8.6) + sidewalk, yAt(U1, 8.5) - sidewalk],
  [2 - sidewalk, -1.4 + sidewalk],
  [-10.5 - sidewalk, -1.4 + sidewalk],
  [2 - sidewalk, 8 - sidewalk],
  [2 - sidewalk, 12 + sidewalk],
  [-6.4, 8 - sidewalk],
].map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]);

export const LAYOUT = {
  // Átfedés nélkül lefedik a ±15-ös területet.
  terraces: [
    { level: 2, rect: [-15, -15, 15, -5] },
    { level: 1, rect: [-15, -5, 15, 4] },
    { level: 0, rect: [-15, 4, 15, 15] },
  ],
  // A `from` szint a téglalap kisebb koordinátájú végén, a `to` a nagyobbikon.
  // Hossz 3,4 (lejtés 0,54 / 3,4 ≈ 1:6,3). A lépcső csak gyalogos.
  ramps: [
    {
      rect: [1.09, -6.7, 2.91, -3.3],
      axis: "y",
      from: 2,
      to: 1,
      stairs: false,
    },
    { rect: [1.09, 2.3, 2.91, 5.7], axis: "y", from: 1, to: 0, stairs: false },
    {
      rect: [-8.35, -6.7, -7.65, -3.3],
      axis: "y",
      from: 2,
      to: 1,
      stairs: true,
    },
    { rect: [-6.75, 2.3, -6.05, 5.7], axis: "y", from: 1, to: 0, stairs: true },
    // a bevásárlóközpont parkolójának két végéből a lakótelep keleti felébe
    { rect: [6.4, 2.95, 7.1, 6.25], axis: "y", from: 1, to: 0, stairs: true },
    { rect: [9.9, 2.95, 10.6, 6.25], axis: "y", from: 1, to: 0, stairs: true },
    // a bevásárlóközpont keleti oldalán fel a kertvárosba
    {
      rect: [14.0, -6.7, 14.7, -3.3],
      axis: "y",
      from: 2,
      to: 1,
      stairs: true,
    },
  ],
  roads: [MAIN, U1, W1, E1, AVENUE, SIDE, L1, L2].map((points) =>
    dense(points),
  ),
  // A mentés a telkeket sorszámmal hivatkozza (H csomópont `lot`): a lista csak
  // bővülhet a végén, a meglévő elemek sorrendje és helye nem változhat.
  lots: [...houses, ...stripHouses, ...flats, ...panels],
  poles,
  pits,
  hub: [3.9, 13.6],
  // A furgon a központ ajtós oldala előtt, a járdán kívül áll (nem akadályozza a
  // forgalmat); a szerelő mögötte, a hátsó ajtó felé fordulva.
  spawn: {
    me: { x: 3.2, y: 13.9 },
    van: { x: 3.2, y: 13.1, a: -Math.PI / 2 },
    angle: -Math.PI / 2,
  },
  // A burkolt tér (plaza) és a parkoló talajszintű: a díszletek állhatnak rajtuk.
  props: [
    { type: "plaza", x: -5.2, y: 0.95, a: 0 },
    { type: "church", x: -2.6, y: 1.8, a: 0 },
    { type: "fountain", x: -6.0, y: 1.0, a: 0 },
    { type: "bench", x: -7.4, y: 0.3, a: 0 },
    { type: "bench", x: -4.6, y: 0.3, a: 0 },
    { type: "bench", x: -8.2, y: 1.6, a: Math.PI / 2 },
    { type: "mall", x: 8.5, y: -3.55, a: 0 },
    { type: "parking", x: 8.5, y: 1.5, a: 0 },
    { type: "car", x: 7.45, y: 0.6, a: Math.PI / 2 },
    { type: "car", x: 7.95, y: 0.6, a: Math.PI / 2 },
    { type: "car", x: 9.45, y: 2.4, a: -Math.PI / 2 },
    { type: "playground", x: -3.0, y: 10.0, a: 0 },
    { type: "bench", x: -4.6, y: 10.6, a: 0 },
    { type: "bench", x: -1.4, y: 10.6, a: 0 },
    { type: "car", x: 0.6, y: 9.6, a: 0 },
    { type: "car", x: 6.5, y: 9.2, a: 0 },
  ],
};
