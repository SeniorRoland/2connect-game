import { draftEmpty } from "./draft.js";
import { renderDraft } from "./draftui.js";
import { renderTutor } from "./tutor.js";
import { addTicketTime, signalHidden } from "./ticket.js";
import { stepIntro } from "./intro.js";
import { stepDezso } from "./dezso.js";
import { damp, updateCamera } from "./camera.js";
import { keyIcon } from "./keyicons.js";
import { VAN } from "./van.js";
import { updateCharacters } from "./characters.js";
import { G } from "./state.js";
import { NAME } from "./name.js";
import { c, cv, ui } from "./state.js";
import { cos, dist, hypot, say, sin } from "./runtime.js";
import { watchFrame } from "./quality.js";
import { renderHelp } from "./help.js";
import { lookStep, moveInput, renderTouch } from "./touch.js";
import { touchWords } from "./touchmode.js";
import { renderInstall } from "./install.js";
import { renderToolbar } from "./toolbar.js";
import { renderer } from "./scene3d.js";
import { walk } from "./population.js";
import { stepAmbient, trafficBlocks } from "./ambient.js";
import { stepPrints } from "./prints.js";
import { stepSnowfall } from "./snowfall.js";
import { audioTick } from "./audio.js";
import { isoHeading, slide, turnToward, walkTarget } from "./movement.js";
import { vehicleStep } from "./vehicle-physics.js";
import { cargoLabel, cargoTarget } from "./vehicle.js";
import { scene, skyScene } from "./renderer.js";
import { addPlayTime } from "./start.js";
import { cancelE, closeRadial, holdDue, openRadial } from "./radial.js";
import { map, mapFoot, renderLegend } from "./map.js";
import { LEVELS, lotDistance, mapHalf, solidDistance } from "./town.js";
import { canMove, groundH, isNewTown, rampAt } from "./terrain.js";
import { vanAllows, vanCorners, walkVanAllows } from "./collide.js";
import { node, cableRun } from "./network.js";
import { metres, metresUp } from "./span.js";
import { clickLabel, eLabel, nearRear } from "./equipment.js";
import { pickNear } from "./aim.js";
import { clockText } from "./daytime.js";
import { guide, playingFPS, release } from "./pointer.js";
import { heistPace, SPEED, stepHeist } from "./glincs.js";
import { drawHeistHud, heistFoot, heistHeader } from "./glincsui.js";
import { fullscreenSupported } from "./fullscreen.js";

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
// Az új település terepe és épületei: a szerelő középpontja nem léphet át
// támfalon, és (ráhagyással) nem megy épületbe vagy nagy díszletbe. Az autó
// téglalapja (collide.js) egyetlen tárgyba sem hatolhat (épület, pad,
// szökőkút, parkoló autó, fa, oszlop), sarkai, orra és fara nem léphet át
// támfalon, és lépcsőre sem hajthat. Ami már bent van (pl. lépcsőn áll), az a
// helyzetén nem ronthat, de kijöhet. A kiinduló pontok a régi irány
// (`fromHeading`) szerint állnak, így a fordulás is csak úgy szabad, hogy
// egyik pont sem kerül át a falon. Gyalog a parkoló saját furgon is akadály
// (collide.js walkVanAllows), mindig a mostani helyén.
export function terrainAllows(
  from,
  to,
  driving,
  heading,
  fromHeading = heading,
) {
  if (driving) {
    const at = (q, d, a) => ({ x: q.x + d * cos(a), y: q.y + d * sin(a) }),
      points = (q, a) => [
        q,
        at(q, VAN.probe, a),
        at(q, -VAN.probe, a),
        ...vanCorners(q, a),
      ],
      f = points(from, fromHeading),
      noStairs = !rampAt(from.x, from.y)?.stairs;
    return (
      points(to, heading).every((q, i) => canMove(f[i], q, noStairs)) &&
      vanAllows(from, to, heading, fromHeading)
    );
  }
  const solid = solidDistance(to.x, to.y);
  return (
    canMove(from, to, false) &&
    !(solid < 0.1 && solid < solidDistance(from.x, from.y)) &&
    walkVanAllows(from, to)
  );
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
    !G.people.some(
      (o) => !o.hidden && personBlocksMovement(o, G.me, q, G.ride, a),
    ) &&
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
  // Előbb fordulással, aztán anélkül; ferdén nekimenve a fal vagy tárgy
  // mentén csúszik (szemből megáll); végül helyben fordul, ha szabad.
  const turned = G.angle,
    slid = (a) => () => slide(G.me, p, (q) => allowed(q, a));
  for (const [q, a] of [
    [() => p, turned],
    [() => p, prev],
    [slid(turned), turned],
    [slid(prev), prev],
    [() => G.me, turned],
  ]) {
    const at = q();
    if (at && allowed(at, a)) {
      G.me = at;
      G.angle = a;
      return;
    }
  }
  G.angle = prev;
}
export function frame(time) {
  const prevAngle = G.angle;
  if (!playingFPS() && (G.pending || document.pointerLockElement === cv))
    release(G.mode == 1 && !G.ride); // panel, térkép: bezáráskor visszakéri
  renderInstall();
  renderTouch();
  // az elforgatás kérése alatt a játék áll
  const raw = G.rotateAsk ? 1e-4 : (time - G.last) / 1000;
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
  // E nyomva tartva: a küszöbnél nyílik a gyorsmenü; panelnél vagy más
  // nézetben az időzítés és a gyűrű megszűnik
  if (G.view != "play" || !ui.hidden || G.ride) {
    cancelE();
    closeRadial();
  } else if (holdDue(time)) openRadial();
  if (playingFPS() && !G.radial) {
    const look = lookStep(G.lookStick, dt);
    G.angle += look.turn;
    G.pitch += look.pitch;
    G.angle +=
      dt * 2.35 * (Number(!!G.keys.arrowright) - Number(!!G.keys.arrowleft));
    G.pitch = Math.max(
      -1.35,
      Math.min(
        1.35,
        G.pitch +
          dt * 1.45 * (Number(!!G.keys.arrowdown) - Number(!!G.keys.arrowup)),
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
  // kezdőképernyő: település nélkül csak az éjszakai égbolt
  if (G.view == "start") {
    skyScene(time);
    document.querySelector("header").hidden = true;
    document.querySelector("footer").hidden = true;
    renderHelp({}, false);
    renderLegend(false);
    requestAnimationFrame(frame);
    return;
  }
  document.querySelector("header").hidden = false;
  if (G.view == "play") {
    addPlayTime(G.g, raw);
    addTicketTime(G.g, raw);
  }
  c.font = "bold 13px system-ui";
  c.textAlign = "center";
  // izometrikus gyalogos: gyorsulva indul, elengedés után rövid kifutással áll meg
  // Shift: futás (gyalog, mindkét nézetben)
  const input = moveInput(G.keys, G.stick, G.ride);
  let rate = G.heist ? heistPace(input.run) : walkTarget({ shift: input.run });
  if (G.view != "play" || G.ride || G.mode == 1) G.walkSpeed = 0;
  if (G.view == "intro") stepIntro(dt);
  if (G.view == "play") {
    let { forward, side } = input;
    if (G.ride) {
      let motion = vehicleStep(
        G.vehicleSpeed,
        G.wheelTurn,
        forward,
        side,
        dt,
        G.heist ? SPEED.van : undefined,
      );
      G.vehicleSpeed = motion.speed;
      G.wheelTurn = motion.steer;
      G.angle += motion.turn;
    } else if (G.mode != 1) {
      let heading = isoHeading(forward, side, G.camTurn);
      if (heading !== null) G.angle = heading;
      const push = Math.min(1, hypot(forward, side)); // félig kitolt kar: lassabb
      G.walkSpeed = damp(
        G.walkSpeed,
        heading === null ? 0 : rate * push,
        10,
        dt,
      );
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
      // csúszáskor a sebesség a ténylegesen megtett úthoz igazodik
      else if (step)
        G.vehicleSpeed *= Math.min(1, dist(oldMe, G.me) / Math.abs(step));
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
  stepHeist(dt, raw, input.run);
  stepPrints(dt);
  stepSnowfall(dt);
  audioTick(dt);
  updateCharacters(dt);
  if (G.mode == 2) G.look = updateCamera(dt, G.ride ? G.van : G.me);
  stepDezso(time);
  if (G.view == "map") map();
  else scene();
  guide();
  let cargo =
    G.mode == 1 && !G.ride && G.doorOpen && nearRear() && G.view == "play"
      ? cargoTarget()
      : null;
  if (cargo) {
    c.fillStyle = "white";
    c.fillText(
      (G.touch ? "" : "E · ") + cargoLabel(cargo),
      G.W / 2,
      G.H / 2 + 25,
    );
  }
  // FPS-ben gyalog mindig van célkereszt: a nézett objektum érhető el
  if (G.mode == 1 && !G.ride && G.view == "play") {
    c.fillStyle = G.near || cargo ? "#ffd84a" : "white";
    c.fillText("+", G.W / 2, G.H / 2);
  }
  const run = cableRun();
  document.querySelector("header").innerHTML = G.heist
    ? heistHeader()
    : "<strong>" +
      NAME +
      "</strong>" +
      '<b class="clock">' +
      clockText() +
      "</b>" +
      G.g.town +
      (LEVELS[G.g.difficulty] ? " · " + LEVELS[G.g.difficulty].name : "") +
      "　<b>" +
      G.g.nodes.filter((n) => n.t == "H" && G.active.has(n.id)).length +
      " / " +
      G.g.nodes.filter((n) => n.t == "H").length +
      " ház</b>　" +
      (G.g.progress?.xp || 0) +
      " XP" +
      (G.g.ticket
        ? '　<b class="warn">Hibajegy: ' +
          G.g.ticket.house +
          touchWords(" · Tipp (J)</b>")
        : G.shortage
          ? touchWords('　<b class="warn">Kevés az anyag – Tipp (J)</b>')
          : "") +
      (G.view == "map"
        ? ""
        : '<small class="hand">' +
          (G.ride ? "Autó" : "Kézben: " + (G.hand || "üres")) +
          (run
            ? " · " +
              G.start +
              " → ? · " +
              (run.over ? '<b class="warn">' : "") +
              metresUp(run.length) +
              (run.limit ? " / " + metres(run.limit) : "") +
              " m" +
              (run.over ? "</b>" : "")
            : "") +
          "</small>");
  renderToolbar(time);
  drawHeistHud(time);
  // Az alsó sáv csak az éppen végrehajtható funkciókat mutatja (a teljes,
  // helyzethez illő billentyűlista a H súgóban van); minden billentyű alatt,
  // más színnel az, amit ott valóban csinál. Ha nincs ilyen, eltűnik.
  const items = [];
  // érintéssel a sáv helyett gombok vannak (touch.js)
  if (G.heist && G.view != "map" && !G.touch)
    items.push(
      ...heistFoot({
        nearVan: dist(G.me, G.van) < VAN.board,
        locked: document.pointerLockElement === cv,
      }),
    );
  else if (G.view != "map" && !G.touch) {
    if (G.ride) items.push(["F", "Kiszállás"]);
    else {
      const locked = document.pointerLockElement === cv,
        fpsPlay = G.mode == 1 && G.view == "play",
        click = clickLabel(),
        e = eLabel();
      if (fpsPlay && !locked) items.push(["Kattintás", "Egér rögzítése"]);
      else if (click) items.push(["Kattintás", click]);
      if (e) items.push(["E", e]);
      items.push(["E nyomva", "Gyorsmenü"]);
      if (G.near?.box && G.near.t != "H") items.push(["T", "Kötéstálca"]);
      if (G.start) items.push(["X", "Kábel megszakítása"]);
      if (nearRear() && !G.start)
        items.push([
          "B",
          "Hátsó ajtó " + (G.doorOpen ? "bezárása" : "nyitása"),
        ]);
      if (dist(G.me, G.van) < VAN.board && !G.start)
        items.push(["F", "Beszállás"]);
      if (fpsPlay && locked) items.push(["Esc", "Kurzor"]);
    }
  }
  if (G.view == "map" && !G.touch)
    items.push(...mapFoot(!!G.g.won && !G.heist, !!G.draftOn, !!G.heist));
  const footHtml = items
      .map(
        ([k, label]) =>
          '<span class="act">' +
          keyIcon(k) +
          "<small>" +
          label +
          "</small></span>",
      )
      .join(""),
    foot = document.querySelector("footer");
  const footShown = footHtml.replace(/　(?! )/g, "&nbsp;&nbsp;");
  if (foot.innerHTML != footShown) foot.innerHTML = footShown;
  foot.hidden = !footHtml;
  renderLegend(
    G.view == "map" && ui.hidden,
    // hibajegynél a terv jelei csak bekapcsolt réteggel: rövidebb lista
    !!((G.g.won && !G.draftOn && (!G.g.ticket || G.planLayer)) || G.dezso),
    !!(G.draftOn
      ? G.draftFrom && G.g.span && node(G.draftFrom).t != "A"
      : run?.limit),
    signalHidden(),
    !G.dezso && !G.planLayer && !draftEmpty(),
    !!G.draftOn,
  );
  renderTutor(raw);
  renderDraft();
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
      won: !!G.g.won,
      planning: !!G.draftOn,
      shortage: !!G.shortage,
      ticket: !!G.g.ticket,
      heist: !!G.heist,
      fsSupported: fullscreenSupported(),
      fullscreen: G.fullscreen,
      escLocked: G.escLocked,
    },
    ui.hidden && (G.view == "play" || G.view == "map"),
  );
  requestAnimationFrame(frame);
}
export function setupLoop() {
  requestAnimationFrame(frame);
}
