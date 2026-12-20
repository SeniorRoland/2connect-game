import { damp, updateCamera } from "./camera.js";
import { VAN } from "./van.js";
import { updateCharacters } from "./characters.js";
import { G } from "./state.js";
import { $, c, cv, ui } from "./state.js";
import { cos, dist, hypot, say, sin } from "./runtime.js";
import { watchFrame } from "./quality.js";
import { renderHelp } from "./help.js";
import { renderer } from "./scene3d.js";
import { walk } from "./population.js";
import { stepAmbient, trafficBlocks } from "./ambient.js";
import { audioTick } from "./audio.js";
import { isoHeading, slide, turnToward, walkTarget } from "./movement.js";
import { vehicleStep } from "./vehicle-physics.js";
import { cargoLabel, cargoTarget } from "./vehicle.js";
import { scene } from "./renderer.js";
import { map } from "./map.js";
import { lotDistance, mapHalf, solidDistance } from "./town.js";
import { canMove, groundH, isNewTown, rampAt } from "./terrain.js";
import { clickLabel, eLabel, nearRear } from "./equipment.js";
import { pickNear } from "./aim.js";
import { guide, playingFPS, release } from "./pointer.js";

export function vehiclePersonDistance(person, position, heading) {
  let dx = person.x - position.x,
    dy = person.y - position.y,
    along = dx * cos(heading) + dy * sin(heading),
    across = -dx * sin(heading) + dy * cos(heading);
  return hypot(
    Math.max(0, Math.abs(along) - 0.46),
    Math.max(0, Math.abs(across) - 0.23),
  );
}
export function personBlocksMovement(person, from, to, driving, heading) {
  let distance = driving
    ? (point) => vehiclePersonDistance(person, point, heading)
    : (point) => dist(person, point);
  return distance(to) < Math.min(distance(from), driving ? 0.07 : 0.12);
}
// Az új település terepe és épületei: a szerelő középpontja, az autó
// középpontja és eleje/hátulja (±0,4) nem léphet át támfalon, az autó lépcsőre
// nem hajthat, és egyik sem megy (ráhagyással) épületbe vagy nagy díszletbe.
// Ami már bent van (pl. lépcsőn áll), az a helyzetén nem ronthat, de kijöhet.
// A kiinduló szondák a régi irány (`fromHeading`) szerint állnak, így a
// fordulás is csak úgy szabad, hogy egyik szonda sem kerül át a falon.
export function terrainAllows(
  from,
  to,
  driving,
  heading,
  fromHeading = heading,
) {
  const probe = driving ? [0, VAN.probe, -VAN.probe] : [0],
    margin = driving ? [VAN.frontMargin, 0.06, 0.06] : [0.1],
    at = (q, d, a) => ({ x: q.x + d * cos(a), y: q.y + d * sin(a) });
  return probe.every((d, i) => {
    const f = at(from, d, fromHeading),
      t = at(to, d, heading),
      solid = solidDistance(t.x, t.y);
    return (
      canMove(f, t, driving && !rampAt(f.x, f.y)?.stairs) &&
      !(solid < margin[i] && solid < solidDistance(f.x, f.y))
    );
  });
}
// A csomópont elérési távolsága a szerelőtől. Az új település telkén álló
// épületet a homlokzatától mérjük: a falától 0,35-ön belül elérhető (a 0,42-es
// eltolás a pontszerű csomópontok 0,77-es küszöbéhez igazít). Más szinten
// (pl. támfal fölött) álló épület nem érhető el.
export function reach(n) {
  if (n.lot == null || !isNewTown()) return dist(n, G.me);
  if (Math.abs(groundH(G.me.x, G.me.y) - groundH(n.x, n.y)) > 0.1)
    return Infinity;
  return Math.max(0, lotDistance(n.lot, G.me.x, G.me.y)) + 0.42;
}
// Egy képkocka elmozdulása: `p` a kívánt új hely, `prev` az irány a képkocka
// elején (G.angle már az új irány). Az új településen a kocsi, ha a fordulással
// együtt nem léphet, előbb fordulás nélkül, aztán helyben fordulva próbál; ha
// egyik sem megy, az iránya is a régi marad.
export function moveTo(p, prev) {
  const allowed = (q, a) =>
    !G.people.some((o) => personBlocksMovement(o, G.me, q, G.ride, a)) &&
    Math.abs(q.x) < mapHalf &&
    Math.abs(q.y) < mapHalf &&
    terrainAllows(G.me, q, G.ride, a, prev) &&
    // közlekedő autóba nem megy bele; ha mégis benne áll, csak távolodhat
    !trafficBlocks(q, G.ride ? 0.2 : 0.1, G.me) &&
    !G.g.nodes.some(
      (n) =>
        "HK".includes(n.t) &&
        dist(n, q) < Math.min(dist(n, G.me), G.ride ? VAN.nodeClear : 0.41),
    );
  if (!G.ride || !isNewTown()) {
    if (allowed(p, G.angle)) G.me = p;
    else if (!G.ride) {
      const slid = slide(G.me, p, (q) => allowed(q, G.angle));
      if (slid) G.me = slid;
    }
    return;
  }
  const turned = G.angle;
  for (const [q, a] of [
    [p, turned],
    [p, prev],
    [G.me, turned],
  ])
    if (allowed(q, a)) {
      G.me = q;
      G.angle = a;
      return;
    }
  G.angle = prev;
}
export function frame(time) {
  const prevAngle = G.angle;
  if (
    !playingFPS() &&
    (G.pending || document.pointerLockElement === cv)
  )
    release(G.mode == 1 && !G.ride); // panel, térkép: bezáráskor visszakéri
  const raw = (time - G.last) / 1000;
  let dt = Math.min(0.05, raw);
  G.last = time;
  // lassú gépen egyszerűbb grafika (quality.js, a petike mintájára)
  if (
    watchFrame(
      Math.min(Math.max(raw, 0), 0.25),
      G.view == "play" && !document.hidden,
    )
  )
    say("Egyszerűbb grafika – hogy gördülékenyebb legyen a játék.");
  if (playingFPS()) {
    G.angle +=
      dt *
      2.35 *
      (Number(!!G.keys.arrowright) - Number(!!G.keys.arrowleft));
    G.pitch = Math.max(
      -1.35,
      Math.min(
        1.35,
        G.pitch +
          dt *
            1.45 *
            (Number(!!G.keys.arrowdown) - Number(!!G.keys.arrowup)),
      ),
    );
  }
  if (G.W != innerWidth || G.H != innerHeight) {
    G.W = cv.width = innerWidth;
    G.H = cv.height = innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(G.W, G.H, false);
  }
  c.clearRect(0, 0, G.W, G.H);
  c.font = "bold 13px system-ui";
  c.textAlign = "center";
  // izometrikus gyalogos: gyorsulva indul, elengedés után rövid kifutással áll meg
  // Shift: futás (gyalog, mindkét nézetben)
  let rate = walkTarget(G.keys);
  if (G.view != "play" || G.ride || G.mode == 1) G.walkSpeed = 0;
  if (G.view == "play") {
    let forward = +!!G.keys.w - +!!G.keys.s,
      side = +!!G.keys.d - +!!G.keys.a;
    if (G.ride) {
      let motion = vehicleStep(G.vehicleSpeed, G.wheelTurn, forward, side, dt);
      G.vehicleSpeed = motion.speed;
      G.wheelTurn = motion.steer;
      G.angle += motion.turn;
    } else if (G.mode != 1) {
      let heading = isoHeading(forward, side, G.camTurn);
      if (heading !== null) G.angle = heading;
      G.walkSpeed = damp(G.walkSpeed, heading === null ? 0 : rate, 10, dt);
      if (G.walkSpeed < 0.002) G.walkSpeed = 0;
      rate = G.walkSpeed;
      forward = G.walkSpeed ? 1 : 0;
      side = 0;
    }
    if (G.ride) side = 0;
    let speed = (dt * rate) / Math.max(1, hypot(forward, side)),
      step = G.ride ? G.vehicleSpeed * dt : speed * forward;
    let p = {
      x: G.me.x + step * cos(G.angle) - speed * side * sin(G.angle),
      y: G.me.y + step * sin(G.angle) + speed * side * cos(G.angle),
    };
    let oldMe = G.me;
    moveTo(p, prevAngle);
    if (G.ride) {
      if (G.me === oldMe && step) G.vehicleSpeed = 0;
      G.wheelSpin += (dist(oldMe, G.me) * Math.sign(step)) / 0.105;
      Object.assign(G.van, G.me, { a: G.angle });
    }
    G.phase = step ? G.phase + dt * 13 : 0;
    // izometrikusan a szerelő körüli kör, FPS-ben csak a nézett pont
    G.near = pickNear(G.g.nodes, G.me, {
      angle: G.mode == 1 && !G.ride ? G.angle : null,
      reachOf: reach,
      lotDist: isNewTown() ? lotDistance : null,
    });
  }
  G.facing =
    G.facing == null || G.ride || G.mode == 1
      ? G.angle
      : turnToward(G.facing, G.angle, dt);
  walk(dt);
  stepAmbient(dt);
  audioTick(dt);
  updateCharacters(dt);
  if (G.mode == 2) G.look = updateCamera(dt, G.ride ? G.van : G.me);
  if (G.view == "map") map();
  else scene();
  guide();
  let cargo =
    G.mode == 1 && !G.ride && G.doorOpen && nearRear() && G.view == "play"
      ? cargoTarget()
      : null;
  if (cargo) {
    c.fillStyle = "white";
    c.fillText("E · " + cargoLabel(cargo), G.W / 2, G.H / 2 + 25);
  }
  // FPS-ben gyalog mindig van célkereszt: a nézett objektum érhető el
  if (G.mode == 1 && !G.ride && G.view == "play") {
    c.fillStyle = G.near || cargo ? "#ffd84a" : "white";
    c.fillText("+", G.W / 2, G.H / 2);
  }
  document.querySelector("header").innerHTML =
    "<strong>2Connect</strong>" +
    G.g.town +
    "　<b>" +
    G.g.nodes.filter((n) => n.t == "H" && G.active.has(n.id)).length +
    " / " +
    G.g.nodes.filter((n) => n.t == "H").length +
    " ház</b>　" +
    (G.g.progress?.xp || 0) +
    " XP";
  $("tip").innerHTML =
    G.view == "map"
      ? "Zöld • van jel<br>Piros • szakadás<br>Szürke • nincs jel<br>Kék nyíl • szerelő"
      : (G.ride ? "Autó" : "Szerelő") +
        "　" +
        ["", "FPS", "Izometrikus"][G.mode] +
        "<p>" +
        (G.hand || "Üres kéz") +
        (G.start ? " • " + G.start + " → ?" : "") +
        "</p>" +
        (time < G.until
          ? G.notice
          : !G.g.edges.length && !G.hand
            ? "B vagy E az autó hátuljánál • Raktárképernyő"
            : G.start
              ? "Kattintás • Második vég rögzítése　X • Mégse"
              : G.hand
                ? "Kattintás • Felszerelés　E • Pont kezelése, kábel törlése"
                : G.near && G.near.t != "H"
                  ? "Kattintás vagy E • Kézbe vétel az inventoriból"
                  : G.mode == 1 && !G.ride
                    ? "Célkereszt • Nézz a pontra a kezeléséhez"
                    : "O • Útmutató és új játék");
  // Az alsó sáv csak az éppen végrehajtható funkciókat mutatja (a teljes,
  // helyzethez illő billentyűlista a H súgóban van); minden billentyű alatt,
  // más színnel az, amit ott valóban csinál. Ha nincs ilyen, eltűnik.
  const items = [];
  if (G.view != "map") {
    if (G.ride) items.push(["F", "Kiszállás"]);
    else {
      const locked = document.pointerLockElement === cv,
        fpsPlay = G.mode == 1 && G.view == "play",
        click = clickLabel(),
        e = eLabel();
      if (fpsPlay && !locked) items.push(["Kattintás", "Egér rögzítése"]);
      else if (click) items.push(["Kattintás", click]);
      if (e) items.push(["E", e]);
      if (G.near?.box && G.near.t != "H") items.push(["T", "Kötéstálca"]);
      if (G.start) items.push(["X", "Kábel megszakítása"]);
      if (nearRear() && !G.start)
        items.push(["B", "Hátsó ajtó " + (G.doorOpen ? "bezárása" : "nyitása")]);
      if (dist(G.me, G.van) < VAN.board && !G.start)
        items.push(["F", "Beszállás"]);
      if (fpsPlay && locked) items.push(["Esc", "Kurzor"]);
    }
  }
  const footHtml =
      G.view == "map"
        ? "<b>KP központ　 O oszlop　 A akna　 H ház　 M vissza</b>"
        : items
            .map(
              ([k, label]) =>
                '<span class="act"><kbd>' +
                k +
                "</kbd><small>" +
                label +
                "</small></span>",
            )
            .join(""),
    foot = document.querySelector("footer");
  const footShown = footHtml.replace(/　(?! )/g, "&nbsp;&nbsp;");
  if (foot.innerHTML != footShown) foot.innerHTML = footShown;
  foot.hidden = !footHtml;
  renderHelp(
    {
      view: G.view,
      mode: G.mode,
      ride: G.ride,
      start: G.start,
      hand: G.hand,
      near: G.near,
      nearRear: nearRear(),
      nearVan: dist(G.me, G.van) < VAN.board,
    },
    ui.hidden && (G.view == "play" || G.view == "map"),
  );
  requestAnimationFrame(frame);
}
export function setupLoop() {
  requestAnimationFrame(frame);
}
