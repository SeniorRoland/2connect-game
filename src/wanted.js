// Glincs Titkos Akciója: észlelés és körözés (mellékhatás nélküli szabályok). Távolságok
// pályaegységben (span.js: 1 egység = 5,5 m), idők másodpercben.
import { metres } from "./span.js";

const unit = 1 / metres(1);
export const units = (m) => m * unit;
// Csillagonként: a kék kör sugara (m), a lecsengés a körön kívül (s), a
// gyalogos rendőrök és a járőrautók száma.
export const STARS = [
  { zone: 0, cool: 0, cops: 2, cars: 1 },
  { zone: 40, cool: 10, cops: 2, cars: 1 },
  { zone: 55, cool: 20, cops: 3, cars: 2 },
  { zone: 70, cool: 35, cops: 4, cars: 2 },
  { zone: 85, cool: 50, cops: 5, cars: 3 },
  { zone: 100, cool: 70, cops: 6, cars: 3 },
];
export const MAX_STARS = STARS.length - 1;
// Látás: hatótáv (m) és a látószög fele.
export const SIGHT = {
  cop: { range: 22, half: (50 * Math.PI) / 180 },
  car: { range: 27, half: (35 * Math.PI) / 180 },
};
// Az észlelésjelző megtelik ennyi idő alatt közvetlen közelről és a látótáv
// szélén; takarásban ennyi idő alatt ürül ki.
export const NOTICE = { near: 0.6, far: 1.5, fade: 2 };
export const LOST_AFTER = 3; // ennyi ideig nem látva a rendőr szem elől téveszt
// Meddig hallja és szagolja meg a kutya (m), és meddig hívja a rendőröket.
export const DOG = { run: 14, walk: 6, crouch: 3, call: 55, rest: 6 };

const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// Milyen közel van a célpont a látótáv széléhez (0…1), vagy null, ha nem
// látszik. `clear(a, b)`: szabad-e a kilátás.
export function sees(eye, target, clear = () => true) {
  const { range, half } = SIGHT[eye.kind],
    reach = units(range) * (target.crouch ? 0.5 : 1),
    dx = target.x - eye.x,
    dy = target.y - eye.y,
    d = Math.hypot(dx, dy);
  if (d > reach) return null;
  if (d > 0.05 && turn(Math.atan2(dy, dx), eye.a) > half) return null;
  return clear(eye, target) ? d / reach : null;
}
export const dogHears = (d, pace) => d <= units(DOG[pace]);

// A körözés állapota. notice: észlelésjelző 0…1; stars: szint; seen: éppen
// látják; lost: mióta nem; cool: a lecsengés hátralevő ideje; spotted: hányszor
// vették észre; zone: a kék kör { x, y, r } vagy null.
export const freshWanted = (scale = 1) => ({
  scale, // a régi, kisebb településen a kör arányosan kisebb
  notice: 0,
  stars: 0,
  seen: false,
  lost: Infinity,
  cool: 0,
  spotted: 0,
  zone: null,
});
export const outside = (w, p) =>
  !w.zone || Math.hypot(p.x - w.zone.x, p.y - w.zone.y) > w.zone.r;
// `look`: a legközelebbi rendőr sees értéke vagy null. Visszatérés: "spotted"
// (új észlelés), "cleared" (lecsengett) vagy null.
export function stepWanted(w, dt, look, p) {
  const visible = look != null;
  if (visible) {
    const time = NOTICE.near + (NOTICE.far - NOTICE.near) * look;
    w.notice = Math.min(1, w.notice + dt / time);
  } else w.notice = Math.max(0, w.notice - dt / NOTICE.fade);
  // folyamatos üldözés: amíg szem előtt van, a kör vele mozog
  const known = w.stars && w.lost < LOST_AFTER;
  if (visible && (known || w.notice >= 1)) {
    let event = null;
    if (!known) {
      w.spotted++;
      w.stars = Math.min(MAX_STARS, w.spotted);
      event = "spotted";
    }
    const s = STARS[w.stars];
    Object.assign(w, {
      notice: 1,
      seen: true,
      lost: 0,
      cool: s.cool,
      zone: { x: p.x, y: p.y, r: units(s.zone) * w.scale },
    });
    return event;
  }
  w.seen = false;
  w.lost += dt;
  if (!w.stars) return null;
  // a lecsengés csak a körön kívül, látótávolságon kívül halad
  if (!visible && outside(w, p)) w.cool -= dt;
  if (w.cool > 0) return null;
  Object.assign(w, {
    stars: 0,
    cool: 0,
    notice: 0,
    zone: null,
    lost: Infinity,
  });
  return "cleared";
}
// Elkapás után a körözés megszűnik, az észlelések száma megmarad.
export const clearWanted = (w) =>
  Object.assign(w, {
    notice: 0,
    stars: 0,
    seen: false,
    lost: Infinity,
    cool: 0,
    zone: null,
  });
