// Takarás próbája (mellékhatás nélkül, Node-tesztből is hívható).
// A szerelő talpától a kamera felé futó látósugár vízszintes iránya (-u, -v),
// egységnyi vízszintes úton t / r-t emelkedik. A szerelő szélességét három
// párhuzamos sugár adja: a közepén és ±margin oldalt. Egy tárgy akkor takar,
// ha valamelyik sugár a tárgy előtt (a szerelőtől a kamera felé) belép a tárgy
// alapterületébe, és ott még a tárgy magassága (h, a szerelő talajától) alatt
// jár. A szerelő mögötti tárgy nem takar.

const lateral = (view) => [view.v, -view.u];

// Három sugár kezdőpontja: a szerelő közepe és két széle (a téglalap alapú
// tárgyak legalább 0,24 szélesek, így egyik sem csúszik át a sugarak között).
function origins(me, view, margin) {
  const [nx, ny] = lateral(view);
  return [0, margin, -margin].map((o) => [me.x + o * nx, me.y + o * ny]);
}

// A látósugár belépése a tárgyba (s, vízszintes út) a magasság alatt marad-e.
// A sugár a szereplő testmagasságából (body, a talajtól) indul: a csak a
// lábát takaró alacsony tárgy nem teszi áttetszővé.
const under = (enter, view, h, body = 0) =>
  body + Math.max(0, enter) * (view.t / view.r) < h + 0.04;

// Elforgatott téglalap alapú tárgy: [x, y, a, hu, hv] (középpont, irány, fél
// méretek, mint a BUILDING_FOOTPRINT / PROP_FOOTPRINT).
export function sightBlocked(me, view, [x, y, a, hu, hv], h, margin, body = 0) {
  const ca = Math.cos(a),
    sa = Math.sin(a),
    dx = -view.u * ca - view.v * sa,
    dy = view.u * sa - view.v * ca;
  return origins(me, view, margin).some(([px, py], k) => {
    const ox = (px - x) * ca + (py - y) * sa,
      oy = -(px - x) * sa + (py - y) * ca;
    let t0 = -Infinity,
      t1 = Infinity;
    for (const [o, d, e] of [
      [ox, dx, hu],
      [oy, dy, hv],
    ]) {
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(o) > e) return false;
        continue;
      }
      let s0 = (-e - o) / d,
        s1 = (e - o) / d;
      if (s0 > s1) [s0, s1] = [s1, s0];
      t0 = Math.max(t0, s0);
      t1 = Math.min(t1, s1);
    }
    // az oldalsó sugár a tárgyban nem indulhat: ilyenkor a tárgy a szereplő
    // mellett áll (pl. a fal mentén halad), nem előtte
    if (k && t0 < 0) return false;
    return t0 <= t1 && t1 > 0 && under(t0, view, h, body);
  });
}

// Kerek alapú tárgy (fa lombja, oszlop, akna): középpont és sugár. A szerelő
// szélessége itt folytonos: a tárgy a szerelő legközelebbi széléhez mér.
export function sightBlockedRound(me, view, x, y, radius, h, margin, body = 0) {
  const ex = x - me.x,
    ey = y - me.y,
    along = -ex * view.u - ey * view.v,
    side = Math.max(0, Math.abs(ex * view.v - ey * view.u) - margin);
  if (side >= radius) return false;
  const q = Math.sqrt(radius * radius - side * side);
  return along + q > 0 && under(along - q, view, h, body);
}
