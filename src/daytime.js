// Napszak a valós helyi idő szerint: a nap állása (Magyarország, É 47,5°,
// K 19°), a fényerő, az ég színe, a lámpák és az óra. A számolás mellékhatás
// nélküli és az idő injektálható: G.clockOverride (Date, ms vagy null) írja
// felül a rendszeridőt (teszt, hibakeresés: __game.G.clockOverride).
// A képkockánkénti alkalmazás (ég, napfény, égbolt-fény) az applyDaytime-ban.
import { G } from "./state.js";

G.clockOverride = null;
export const LAT = (47.5 * Math.PI) / 180,
  LON = 19;
const DEG = Math.PI / 180;

export function clockNow() {
  return G.clockOverride != null ? new Date(G.clockOverride) : new Date();
}
const two = (n) => String(n).padStart(2, "0");
// A HUD órája: óó:pp.
export const clockText = (d = clockNow()) =>
  two(d.getHours()) + ":" + two(d.getMinutes());
// A toronyóra mutatóinak szöge (radián, 12 óránál 0, az óramutató járása
// szerint nő).
export function handAngles(d = clockNow()) {
  const m = d.getMinutes() + d.getSeconds() / 60,
    h = (d.getHours() % 12) + m / 60;
  return { hour: (h / 12) * 2 * Math.PI, minute: (m / 60) * 2 * Math.PI };
}
// A nap magassága és iránya (azimut délről nyugat felé) a helyi időből.
export function sunPosition(d = clockNow()) {
  const start = Date.UTC(d.getUTCFullYear(), 0, 1),
    doy = (d.getTime() - start) / 864e5,
    decl = 23.44 * DEG * Math.sin((2 * Math.PI * (284 + doy)) / 365),
    utc = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600,
    H = (utc + LON / 15 - 12) * 15 * DEG,
    sinEl =
      Math.sin(LAT) * Math.sin(decl) +
      Math.cos(LAT) * Math.cos(decl) * Math.cos(H),
    elevation = Math.asin(sinEl),
    azimuth = Math.atan2(
      Math.sin(H),
      Math.cos(H) * Math.sin(LAT) - Math.tan(decl) * Math.cos(LAT),
    );
  return { elevation, azimuth };
}
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => {
  let out = 0;
  for (const s of [16, 8, 0]) {
    const ca = (a >> s) & 255,
      cb = (b >> s) & 255;
    out |= Math.round(ca + (cb - ca) * t) << s;
  }
  return out;
};
export const SKY = { night: 0x0c1430, dusk: 0xe8976a, day: 0x9bd6f5 };
// A napszak minden számolt értéke: daylight 0 (éjjel) – 1 (nappal), lamps
// 0 – 1 (az utcai lámpák fénye: szürkülettől világít), sky az ég színe,
// sun / hemi a két fény erőssége, dir a napfény iránya (three
// koordinátában, x kelet, y észak, z fel; legalább ~9° magasról, hogy az
// árnyék ne nyúljon végtelenre).
export function dayLight(d = clockNow()) {
  const { elevation, azimuth } = sunPosition(d),
    el = elevation / DEG,
    daylight = smooth(-6, 8, el),
    lamps = 1 - smooth(-1, 4, el),
    dusk = Math.max(0, 1 - Math.abs(el - 1) / 7) * 0.55,
    sky = mix(mix(SKY.night, SKY.day, daylight), SKY.dusk, dusk),
    lift = Math.max(elevation, 0.16);
  return {
    elevation,
    daylight,
    lamps,
    sky,
    sun: 2.1 * smooth(-2, 10, el),
    hemi: 1.95 * (0.2 + 0.8 * daylight),
    hemiColor: mix(0x6a7fb8, 0xf3faff, daylight),
    dir: {
      x: -Math.sin(azimuth) * Math.cos(lift),
      y: -Math.cos(azimuth) * Math.cos(lift),
      z: Math.sin(lift),
    },
  };
}
// Képkockánként: az ég, a nap és az égbolt-fény a napszakhoz igazodik.
// (A három-objektumokat a hívó adja, így ez a modul Node-ban is betölthető.)
export function applyDaytime({ scene, sun, hemi, sunDir }, d = clockNow()) {
  const L = dayLight(d);
  scene.background.setHex(L.sky);
  sun.intensity = L.sun;
  hemi.intensity = L.hemi;
  hemi.color.setHex(L.hemiColor);
  sunDir.set(L.dir.x, L.dir.y, L.dir.z).normalize();
  G.lamps = L.lamps;
  G.daylight = L.daylight;
  return L;
}
