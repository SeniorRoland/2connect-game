// Hangok (10. szakasz): madárcsicsergés, szökőkút, autók, léptek. Minden hang
// WebAudio-val szintetizált (nincs hangfájl, nincs hálózat), a petike-a-parkban
// hangmotorjának mintájára. A böngésző csak felhasználói mozdulat (kattintás,
// billentyű) után enged hangot: a hangkörnyezet az elsőnél indul. N némít;
// a hangerő a menüben állítható; mindkettőt a böngésző megjegyzi
// (localStorage "2connect.hang", a field3 mentéstől külön).
import { G, worldRuns } from "./state.js";
import { dist } from "./runtime.js";
import { fountains } from "./ambient.js";
import { sleighAt } from "./sleigh.js";
import { winterOn } from "./winter.js";

const KEY = "2connect.hang";
export function readSoundPrefs(text) {
  try {
    const p = JSON.parse(text || "null");
    if (p && typeof p.vol == "number")
      return { muted: !!p.muted, vol: Math.max(0, Math.min(1, p.vol)) };
  } catch {
    /* hibás tárolt érték: alapértelmezés */
  }
  return { muted: false, vol: 0.6 };
}
// beágyazott (sandbox) oldalon a localStorage elérése is kivételt dobhat
const stored = () => {
  try {
    return globalThis.localStorage?.getItem(KEY);
  } catch {
    return null;
  }
};
let prefs = readSoundPrefs(stored());
G.sound = prefs;
const store = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* nem tárolható */
  }
};
// Távolság szerinti halkulás (egységben; 6 egység ≈ 33 m-en túl néma).
export const distanceGain = (d, range = 6) =>
  Math.max(0, Math.min(1, 1 - d / range)) ** 2;

let ctx = null,
  master = null,
  noiseBuffer = null,
  fountainGain = null,
  engines = [];
const level = () => (prefs.muted ? 0 : prefs.vol);
function applyLevel() {
  if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05);
}
export function toggleMute() {
  prefs = { ...prefs, muted: !prefs.muted };
  G.sound = prefs;
  store();
  applyLevel();
  return prefs.muted;
}
export function setVolume(value) {
  prefs = { muted: false, vol: Math.max(0, Math.min(1, +value / 100 || 0)) };
  G.sound = prefs;
  store();
  applyLevel();
}

// A télapó „Hohohó”-ja: BigSoundBank #2077 (Joseph Sardin, CC0), helyben.
export const HOHOHO_URL =
  (import.meta.env?.BASE_URL ?? "./") + "sounds/hohoho.ogg";
// Hangfájl betöltése; bármilyen hibánál null (akkor csak a csengő szól).
export async function loadSound(audio, url, get = globalThis.fetch) {
  try {
    const res = await get(url);
    if (!res.ok) return null;
    return await audio.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}
let hohoho = null,
  hohohoFlight = null;
function playBuffer(buffer, gain) {
  const src = ctx.createBufferSource(),
    g = ctx.createGain();
  src.buffer = buffer;
  g.gain.value = gain;
  src.connect(g).connect(master);
  src.start();
}
function start() {
  if (ctx || !globalThis.AudioContext) return;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = level();
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp);
  comp.connect(ctx.destination);
  loadSound(ctx, HOHOHO_URL).then((b) => (hohoho = b));
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0, b = 0; i < data.length; i++) {
    b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); // tompított (rózsaszínes) zaj
    data[i] = b * 6 + (Math.random() * 2 - 1) * 0.15;
  }
  // szökőkút: folyamatos, szűrt zaj, a közelség szerinti hangerővel
  const water = ctx.createBufferSource();
  water.buffer = noiseBuffer;
  water.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1400;
  band.Q.value = 0.6;
  fountainGain = ctx.createGain();
  fountainGain.gain.value = 0;
  water.connect(band).connect(fountainGain).connect(master);
  water.start();
  // motorok: a szerelőautó és a legközelebbi közlekedő autó
  engines = [0, 1].map(() => {
    const osc = ctx.createOscillator(),
      low = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = 45;
    low.type = "lowpass";
    low.frequency.value = 320;
    gain.gain.value = 0;
    osc.connect(low).connect(gain).connect(master);
    osc.start();
    return { osc, gain };
  });
}
export function setupAudio() {
  const go = () => {
    start();
    ctx?.resume?.();
  };
  addEventListener("pointerdown", go);
  addEventListener("keydown", go);
}

function tone(f0, f1, dur, vol, delay = 0) {
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function burst(freq, dur, vol, delay = 0, type = "bandpass") {
  const t = ctx.currentTime + delay,
    src = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  src.buffer = noiseBuffer;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.02);
}
// Négyféle énekesmadár (csip-csip-csip, trilla, „tszí-ü”, csicsergés).
function bird(gain) {
  const k = Math.floor(Math.random() * 4),
    f = 2600 + Math.random() * 1800,
    v = (0.035 + Math.random() * 0.03) * gain;
  if (v < 0.002) return;
  if (k == 0) for (let i = 0; i < 3; i++) tone(f, f * 1.4, 0.06, v, i * 0.11);
  else if (k == 1)
    for (let i = 0, n = 6 + Math.floor(Math.random() * 6); i < n; i++)
      tone(f * 1.15, f * 0.85, 0.03, v * 0.8, i * 0.042);
  else if (k == 2) {
    tone(f * 1.25, f * 0.75, 0.15, v);
    tone(f * 1.25, f * 0.75, 0.15, v, 0.23);
  } else
    for (let i = 0; i < 4; i++)
      tone(f * (1 + (i % 2) * 0.22), f * 0.9, 0.08, v * 0.7, i * 0.1);
}
const flap = (gain) => {
  for (let i = 0; i < 6; i++)
    burst(800, 0.05, 0.12 * gain * (1 - i * 0.1), i * 0.075);
};

// Duda: két, kissé elhangolt négyszögjel szűrve; egy hosszú vagy két rövid.
function honk(gain, twice) {
  if (gain < 0.01) return;
  for (const [delay, dur] of twice
    ? [
        [0, 0.14],
        [0.2, 0.18],
      ]
    : [[0, 0.55]])
    for (const f of [392, 494]) {
      const t = ctx.currentTime + delay,
        o = ctx.createOscillator(),
        low = ctx.createBiquadFilter(),
        g = ctx.createGain();
      o.type = "square";
      o.frequency.value = f;
      low.type = "lowpass";
      low.frequency.value = 1800;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06 * gain, t + 0.02);
      g.gain.setValueAtTime(0.06 * gain, t + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(low).connect(g).connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
}
// Kutyaugatás: két-három rövid, lefelé hajló vakkantás.
function bark(gain) {
  for (let i = 0; i < 3; i++) {
    tone(520, 210, 0.13, 0.22 * gain, i * 0.24);
    burst(900, 0.11, 0.35 * gain, i * 0.24);
  }
}
// Rendőrsziréna: két hang váltakozva.
function siren() {
  for (let i = 0; i < 6; i++)
    tone(i % 2 ? 580 : 435, i % 2 ? 580 : 435, 0.32, 0.07, i * 0.34);
}
// Varjú: 2–4 rekedt „káá”. Két, kissé elhangolt fűrészfog (a hangmagasság ívben
// emelkedik, majd lehajlik) 70 Hz körüli remegéssel és zajjal, a torok
// rezonanciáit adó sávszűrőkön át. A környezet (ac, out, zaj) paraméter, így
// a hang külön (OfflineAudioContext) is lejátszható.
export function crowCall(ac, out, noise, gain, at = ac.currentTime) {
  const calls = 2 + Math.floor(Math.random() * 3),
    pitch = 400 + Math.random() * 90;
  for (let i = 0, t = at; i < calls; i++) {
    const dur = 0.26 + Math.random() * 0.12,
      vol = gain * (1 - 0.12 * i),
      env = ac.createGain(),
      rough = ac.createGain(),
      mix = ac.createGain(),
      end = t + dur + 0.05;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.035);
    env.gain.setValueAtTime(vol, t + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    rough.gain.value = 0.62;
    const lfo = ac.createOscillator(),
      depth = ac.createGain();
    lfo.type = "triangle";
    lfo.frequency.value = 62 + Math.random() * 18;
    depth.gain.value = 0.38;
    lfo.connect(depth).connect(rough.gain);
    lfo.start(t);
    lfo.stop(end);
    for (const [ratio, level] of [
      [1, 0.5],
      [1.035, 0.4],
    ]) {
      const o = ac.createOscillator(),
        g = ac.createGain(),
        f = pitch * ratio;
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f * 0.82, t);
      o.frequency.linearRampToValueAtTime(f, t + dur * 0.3);
      o.frequency.linearRampToValueAtTime(f * 0.76, t + dur);
      g.gain.value = level;
      o.connect(g).connect(mix);
      o.start(t);
      o.stop(end);
    }
    const hiss = ac.createBufferSource(),
      hissGain = ac.createGain();
    hiss.buffer = noise;
    hissGain.gain.value = 0.55;
    hiss.connect(hissGain).connect(mix);
    hiss.start(t, Math.random() * 1.5);
    hiss.stop(end);
    for (const [freq, q, level] of [
      [1150, 3, 1],
      [1700, 4, 0.9],
      [2700, 5, 0.35],
    ]) {
      const band = ac.createBiquadFilter(),
        g = ac.createGain();
      band.type = "bandpass";
      band.frequency.value = freq;
      band.Q.value = q;
      g.gain.value = level;
      mix.connect(band).connect(g).connect(rough);
    }
    rough.connect(env).connect(out);
    t += dur + 0.13 + Math.random() * 0.1;
  }
}
let birdClock = 1.5,
  stepClock = 0;
// Képkockánként: a környezet hangjai a szerelő (vezetés közben az autó) helyéhez.
let jingleClock = 0;
export function audioTick(dt) {
  const events = G.soundEvents;
  G.soundEvents = [];
  if (!ctx || ctx.state != "running") return;
  const here = G.ride ? G.van : G.me,
    t = ctx.currentTime;
  for (const e of events)
    if (e.type == "flap") flap(distanceGain(dist(e, here), 4));
    else if (e.type == "caw") {
      const gain = 0.16 * distanceGain(dist(e, here), 9);
      if (gain > 0.002) crowCall(ctx, master, noiseBuffer, gain);
    } else if (e.type == "beep")
      // tolatásjelző
      tone(1180, 1180, 0.24, 0.05 * distanceGain(dist(e, here), 8));
    else if (e.type == "door") {
      burst(260, 0.09, 0.3, 0, "lowpass");
      burst(170, 0.12, 0.4, 0.75, "lowpass");
    } else if (e.type == "bark") bark(0.3 + distanceGain(dist(e, here), 5));
    else if (e.type == "siren") siren();
    else if (e.type == "honk") honk(distanceGain(dist(e, here), 8), e.twice);
  // a télapó szánjának csengője, amíg a település fölött repül
  const sleigh = winterOn() && sleighAt(performance.now() / 1000);
  // megjelenéskor (repülésenként egyszer) a télapó „Hohohó”-ja
  const flight = G.sleighAnchor?.start;
  if (sleigh && flight != null && flight !== hohohoFlight) {
    hohohoFlight = flight;
    if (hohoho) playBuffer(hohoho, 0.45);
  }
  if (sleigh && (jingleClock -= dt) <= 0) {
    jingleClock = 0.22 + Math.random() * 0.12;
    const gain = 0.06 * distanceGain(dist(sleigh, here), 14);
    if (gain > 0.001) {
      tone(2350, 2150, 0.14, gain);
      tone(3100, 2900, 0.1, gain * 0.6, 0.05);
    }
  }
  // madarak a közeli fákon
  if ((birdClock -= dt) <= 0) {
    birdClock = 1 + Math.random() * 2.5;
    const trees = G.g.trees.filter(
      ([x, y]) => Math.hypot(x - here.x, y - here.y) < 6,
    );
    if (trees.length) {
      const [x, y] = trees[Math.floor(Math.random() * trees.length)];
      bird(distanceGain(Math.hypot(x - here.x, y - here.y)));
    }
  }
  const nearFountain = Math.min(
    Infinity,
    ...fountains().map((f) => dist(f, here)),
  );
  fountainGain.gain.setTargetAtTime(
    winterOn() ? 0 : 0.35 * distanceGain(nearFountain, 4),
    t,
    0.3,
  );
  // a szerelőautó motorja: alapjárat, a sebességgel emelkedő fordulat
  const own = engines[0],
    speed = Math.abs(G.vehicleSpeed || 0);
  own.gain.gain.setTargetAtTime(G.ride ? 0.05 + speed * 0.06 : 0, t, 0.15);
  own.osc.frequency.setTargetAtTime(42 + speed * 55, t, 0.15);
  // a legközelebbi közlekedő autó
  const car = G.traffic.reduce(
      (best, c) => (!best || dist(c, here) < dist(best, here) ? c : best),
      null,
    ),
    other = engines[1];
  other.gain.gain.setTargetAtTime(
    car ? 0.09 * distanceGain(dist(car, here), 4) : 0,
    t,
    0.2,
  );
  if (car) other.osc.frequency.setTargetAtTime(50 + car.speed * 45, t, 0.2);
  // léptek: gyalog, haladás közben, futáskor sűrűbben
  const walking = !G.ride && worldRuns() && G.phase > 0;
  if (walking && (stepClock -= dt) <= 0) {
    stepClock = G.keys?.shift ? 0.28 : 0.42;
    burst(700 + Math.random() * 300, 0.06, 0.18, 0, "lowpass");
  } else if (!walking) stepClock = 0;
}
