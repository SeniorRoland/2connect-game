// Karácsonyi téma: hóesés (a petike-a-parkban snow5.js mintájára). A
// pelyhek a kamera fókusza körüli dobozban lassan, imbolyogva hullanak, a
// szél kicsit sodorja őket; ami földet ér vagy kisodródik, a doboz tetején,
// illetve túloldalán újra indul. Havazó és szünetelő szakaszok váltakoznak;
// a pelyhek száma a grafikai szinttől függ. A lépést a loop, a rajzot a
// renderer képkockája hívja.
import { G } from "./state.js";
import { groundH } from "./terrain.js";
import { cube } from "./renderer.js";
import { winterOn } from "./winter.js";

export const FLAKES = [120, 250, 400],
  // a doboz félszélessége és magassága a fókusz fölött (egység ≈ 5,6 m)
  SNOW_BOX = 4,
  SNOW_TOP = 2.5;
const R = (a, b) => a + Math.random() * (b - a);

export function resetSnowfall() {
  G.snow = { flakes: [], falling: true, t: R(40, 90), dense: 1, wind: 0.05 };
}
resetSnowfall();
const focus = () => (G.ride ? G.van : G.mode == 2 && G.look) || G.me;
function spawn(f, c, top) {
  f.x = c.x + R(-SNOW_BOX, SNOW_BOX);
  f.y = c.y + R(-SNOW_BOX, SNOW_BOX);
  f.h = groundH(c.x, c.y) + (top ? SNOW_TOP - R(0, 0.3) : R(0, SNOW_TOP));
  return f;
}
export const shownFlakes = () =>
  Math.floor(G.snow.flakes.length * G.snow.dense);

export function stepSnowfall(dt) {
  const S = G.snow,
    c = focus();
  if (!winterOn() || !c) return void (S.flakes.length = 0);
  const n = FLAKES[G.quality?.level ?? 2] ?? FLAKES[2];
  while (S.flakes.length < n)
    S.flakes.push(
      spawn({ v: R(0.1, 0.18), ph: R(0, 6.28), sw: R(0.02, 0.06) }, c),
    );
  S.flakes.length = n;
  if ((S.t -= dt) <= 0) {
    S.falling = !S.falling;
    S.t = S.falling ? R(40, 90) : R(30, 80);
    S.wind = R(0.01, 0.09);
  }
  S.dense += ((S.falling ? 1 : 0) - S.dense) * Math.min(1, dt * 0.15);
  if (S.dense < 0.01 && !S.falling) S.dense = 0;
  const t = (G.last || 0) / 1000;
  for (const f of S.flakes) {
    f.h -= f.v * dt;
    f.x += (S.wind + Math.sin(t * 1.3 + f.ph) * f.sw) * dt;
    f.y += (S.wind * 0.5 + Math.cos(t * 1.1 + f.ph) * f.sw * 0.6) * dt;
    // a dobozból kisodródott pehely a túloldalon jön vissza
    if (f.x < c.x - SNOW_BOX) f.x += 2 * SNOW_BOX;
    else if (f.x > c.x + SNOW_BOX) f.x -= 2 * SNOW_BOX;
    if (f.y < c.y - SNOW_BOX) f.y += 2 * SNOW_BOX;
    else if (f.y > c.y + SNOW_BOX) f.y -= 2 * SNOW_BOX;
    const g = groundH(f.x, f.y);
    if (f.h < g || f.h > g + SNOW_TOP + 1) spawn(f, c, true);
  }
}

// Apró, árnyék nélküli (lapos) fehér kockák.
export function drawSnowfall(near) {
  if (!winterOn()) return;
  const S = G.snow,
    shown = shownFlakes(),
    t = (G.last || 0) / 1000;
  G.lift = 0;
  for (let i = 0; i < shown; i++) {
    const f = S.flakes[i];
    if (!near(f.x, f.y, 0.02)) continue;
    cube(f.x, f.y, f.h, 0.008, 0.008, 0.014, 0xffffff, f.ph + t * 0.7);
  }
}
