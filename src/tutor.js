// Első lépések: feladatkártya, amely a legegyszerűbb ház bekötésén végigvezet.
// A kijelölt ház a mentésben él (G.g.tutor), a teendő mindig a hálózat
// állapotából adódik (tutorStep), így a játékos el is térhet tőle. Az útvonal a
// referenciatervé, a már meglévő kábelek mentén.
import { G, sizes, types, ui } from "./state.js";
import { HUB } from "./ids.js";
import { apartmentCount, fib, incoming, node, signalPath } from "./network.js";
import { btn, dist, save } from "./runtime.js";
import { isoView } from "./movement.js";
import { metres } from "./span.js";
import { mapLeft } from "./map.js";
import { nearRear } from "./equipment.js";
import { keyIcon } from "./keyicons.js";

const KEY = "2connect.elsolepesek"; // "kesz": magától többet nem indul
const seen = () => {
  try {
    return globalThis.localStorage?.getItem(KEY) == "kesz";
  } catch {
    return false;
  }
};
function markDone() {
  try {
    globalThis.localStorage?.setItem(KEY, "kesz");
  } catch {
    /* nem tárolható */
  }
}

// A ház útja a központtól: { a, b, k, e } szakaszok, e a megépült kábel.
export function tutorRoute(house) {
  const hops = [],
    done = new Set();
  let id = house;
  while (id != HUB) {
    if (done.has(id)) return null;
    done.add(id);
    const n = node(id),
      e = n && incoming(n)[0],
      step = e || G.g.plan?.edges.find((x) => x.b == id);
    if (!step) return null;
    hops.unshift({ a: step.a, b: id, k: step.k, e: e || null });
    id = step.a;
  }
  return hops;
}
const planned = (id) => {
  const list = G.g.plan?.splitters[id] || [];
  // szintenként egy osztó elég a ház eléréséhez
  return [1, 2].map((l) => list.find((s) => s.level == l)).filter(Boolean);
};
const spliced = (n, e) => {
  const fibers = fib(e);
  return n.links.some(([a, b]) => fibers.includes(a) || fibers.includes(b));
};
// A teendők sorban: oda a kábelek és dobozok, visszafelé a szálkötések.
function tasks(hops) {
  const there = [],
    back = [];
  hops.forEach((h, i) => {
    if (i) {
      const n = node(h.a);
      there.push({ kind: "box", n, done: !!n.box });
      back.unshift({
        kind: "splice",
        n,
        from: hops[i - 1],
        to: h,
        done: !!h.e && spliced(n, h.e),
      });
    }
    there.push({ kind: "cable", h, done: !!h.e });
  });
  return [...there, ...back];
}
// A legkönnyebb még sötét ház: kevés lakás, rövid út.
export function tutorHouse() {
  const list = G.g.nodes
    .filter((n) => n.t == "H" && !G.active.has(n.id))
    .map((n) => ({
      id: n.id,
      flats: apartmentCount(n),
      left: tutorRoute(n.id)?.filter((h) => !h.e).length,
    }))
    .filter((x) => x.left != null)
    .sort((a, b) => a.flats - b.flats || a.left - b.left);
  return list[0]?.id || null;
}

const chip = (id) => "{" + (id == HUB ? "KP" : id) + "}",
  isNear = (id) => G.near?.id == id,
  goTo = (id, then) =>
    (isNear(id) ? "" : "Menj ide: " + chip(id) + ". ") + then;
// Amit most tenni kell: { text, at, done, total } vagy { finished: true };
// null, ha nincs vezetés. A szövegben [E] billentyű, {A3} pontcímke.
export function tutorStep() {
  const house = G.g?.tutor && node(G.g.tutor);
  if (!house) return null;
  if (G.active.has(house.id)) return { finished: true };
  const hops = tutorRoute(house.id);
  if (!hops) return null;
  const list = tasks(hops),
    task = list.find((t) => !t.done),
    say = (text, at = null) => ({
      text,
      at,
      done: list.filter((t) => t.done).length,
      total: list.length,
    });
  if (!task) {
    // minden megvan, mégsem él: a jelút megmondja, hol akad el
    const stop = signalPath(house).stop;
    return say(
      "Még nem ér el a jel ide: " +
        chip(house.id) +
        ". " +
        (stop?.text || "Vizsgáld meg a pontokat: [E]."),
      stop?.at || house.id,
    );
  }
  const c = G.g.carried || {},
    pack = (what) => {
      if (G.ride) return say("Szállj ki: [F], és menj az autó hátuljához.");
      if (G.view == "bag")
        return say("Kell még: " + what + ". Kattints: Mindent felvesz.");
      return say(
        (nearRear() ? "" : "Menj az autó hátuljához. ") +
          "Kell még: " +
          what +
          ". [E] nyitja a rakteret, ott: Mindent felvesz.",
        nearRear() ? null : "van",
      );
    };
  if (task.kind == "cable") {
    const { a, b, k } = task.h,
      name = types[k].join("×") + " kábel";
    if (G.start && G.start != a)
      return say(
        "Ez a kábel most innen indul: " +
          chip(G.start) +
          ". Szakítsd meg: [X], a következő innen megy: " +
          chip(a) +
          ".",
      );
    if (G.start)
      return say(
        isNear(b)
          ? "Megérkeztél: rögzítsd a kábel másik végét: [E]."
          : "Húzd el a kábelt idáig: " + chip(b) + ", és ott rögzítsd: [E].",
        b,
      );
    if (!c.cables?.[k]) return pack(name);
    if (!G.hand.startsWith("Kábel") || G.g.tool != k)
      return say("Vedd kézbe: " + name + " [" + (k + 1) + "].", a);
    return say(goTo(a, "Innen indul a kábel: [Kattintás]."), a);
  }
  if (task.kind == "box") {
    if (!c.boxes?.[0]) return pack("kötődoboz");
    if (G.start)
      return say(
        "Előbb fejezd be a megkezdett kábelt, vagy szakítsd meg: [X].",
      );
    if (G.hand != "Doboz")
      return say("Vedd kézbe a kötődobozt: [5].", task.n.id);
    return say(
      goTo(task.n.id, "Szereld fel a dobozt: [Kattintás]."),
      task.n.id,
    );
  }
  const { n, from, to } = task,
    next = planned(n.id)[n.sp.length];
  if (next) {
    const i = sizes.indexOf(next.size);
    if (!c.splitters?.some((s) => s[i]))
      return pack("1:" + next.size + " osztó");
  }
  if (G.view != "tray" || G.sel != n.id)
    return say(
      goTo(n.id, "Nyisd ki a kötéstálcát: [T], ott kötöd össze a szálakat."),
      n.id,
    );
  if (next)
    return say(
      (n.sp.length
        ? "Kattints az S" + n.sp.length + " osztó egyik kimenetére"
        : "Kattints bal oldalt a bejövő K" + from.e.id + " szálára") +
        ", és a menüből tegyél rá 1:" +
        next.size +
        " osztót. Így egy szál több házat is ellát.",
      n.id,
    );
  return say(
    (n.sp.length
      ? "Kattints az S" + n.sp.length + " osztó egyik kimenetére"
      : "Kattints bal oldalt a bejövő K" + from.e.id + " szálára") +
      ", majd jobb oldalt a kimenő K" +
      to.e.id +
      " szálára (" +
      to.a +
      " → " +
      to.b +
      ").",
    n.id,
  );
}

export const canTutor = () => !!G.g && !G.g.won && !!tutorHouse();
export function startTutor() {
  const house = tutorHouse();
  if (house) G.g.tutor = house;
  return house;
}
// Az első könnyű játékban magától indul, ha a böngészőben még nem volt.
export function firstTutor(level) {
  if (level == "easy" && !seen()) startTutor();
}
export function stopTutor() {
  if (G.g) delete G.g.tutor;
  G.tutorAt = null;
  markDone();
  save();
}

// Merre van a cél a képernyőn: 0 előre (fel), óramutató járása szerint, rad.
export function tutorArrow(p) {
  const up = G.mode == 1 ? G.angle : isoView(G.camTurn || 0);
  return Math.atan2(p.y - G.me.y, p.x - G.me.x) - up;
}
export const tutorHtml = (text) =>
  text
    .replace(/\[([^\]]+)\]/g, (_, k) => keyIcon(k))
    .replace(/\{([^}]+)\}/g, '<b class="at">$1</b>');

const VIEWS = ["play", "map", "tray", "bag", "node", "inventory"],
  FINISH_TIME = 14; // s
let card = null,
  shown = "",
  finishedFor = 0;
export function setupTutor() {
  card = document.createElement("div");
  card.id = "tutor";
  card.hidden = true;
  card.innerHTML =
    '<div class="tutor-head"><b></b>' +
    btn('<span aria-hidden="true">×</span>', "stopTutor").replace(
      "<button",
      '<button title="Első lépések elrejtése" aria-label="Első lépések elrejtése"',
    ) +
    '</div><p role="status"></p><div class="tutor-way"><i>↑</i><span></span></div>';
  // panelben is ott lehet: a kattintást ne kapja meg a panel kezelője is
  card.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!e.target.closest("[data-action]")) return;
    finishedFor = 0;
    stopTutor();
  });
}
// Képkockánként; panel nyitásakor a kártya a panel tetejére költözik.
export function renderTutor(dt) {
  if (!card) return;
  let step = tutorStep();
  if (step?.finished) {
    stopTutor();
    finishedFor = FINISH_TIME;
    step = null;
  }
  finishedFor = Math.max(0, finishedFor - dt);
  if (!step && finishedFor)
    step = {
      text: "Kész, él az első ház! A többi ugyanígy megy: ahol osztó van, onnan új kábellel érhető el a következő. Az O menüben kérhetsz további vezetést.",
      done: 1,
      total: 1,
    };
  G.tutorAt = step?.at && step.at != "van" ? step.at : null;
  card.hidden = !step || !VIEWS.includes(G.view);
  if (card.hidden) return;
  const head = ui.hidden ? null : ui.querySelector(".panel-head");
  if (head) {
    if (card.parentNode != ui) head.after(card);
  } else if (card.parentNode != document.body) document.body.append(card);
  const key = step.text + step.done;
  if (key != shown) {
    shown = key;
    card.querySelector("b").textContent =
      "Első lépések · " +
      (step.done < step.total ? step.done + 1 + " / " + step.total : "kész");
    card.querySelector("p").innerHTML = tutorHtml(step.text);
  }
  if (!head)
    card.style.top =
      Math.round(
        document.querySelector("header").getBoundingClientRect().bottom + 10,
      ) + "px";
  // a térképen a bal oldali szabad sávba fér, hogy pontot ne takarjon
  card.style.width =
    G.view == "map" && !head
      ? Math.max(200, Math.min(340, Math.floor(mapLeft()) - 26)) + "px"
      : "";
  const p = step.at == "van" ? G.van : step.at && node(step.at),
    way = card.querySelector(".tutor-way"),
    far = p && G.view == "play" && !isNear(step.at);
  way.hidden = !far;
  if (far) {
    way.querySelector("i").style.transform = `rotate(${tutorArrow(p)}rad)`;
    way.querySelector("span").textContent =
      (step.at == "van" ? "autó" : step.at) +
      " · " +
      Math.round(metres(dist(G.me, p))) +
      " m";
  }
}
