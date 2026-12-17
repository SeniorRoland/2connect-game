function vehiclePersonDistance(person, position, heading) {
  let dx = person.x - position.x,
    dy = person.y - position.y,
    along = dx * cos(heading) + dy * sin(heading),
    across = -dx * sin(heading) + dy * cos(heading);
  return hypot(
    Math.max(0, Math.abs(along) - 0.46),
    Math.max(0, Math.abs(across) - 0.23),
  );
}
function personBlocksMovement(person, from, to, driving, heading) {
  let distance = driving
    ? (point) => vehiclePersonDistance(person, point, heading)
    : (point) => dist(person, point);
  return distance(to) < Math.min(distance(from), driving ? 0.07 : 0.25);
}
function frame(time) {
  if (!playingFPS() && (soft || pending || document.pointerLockElement === cv))
    release();
  let dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  if (playingFPS()) {
    angle +=
      dt *
      2.35 *
      ((soft ? edge : 0) +
        Number(!!keys.arrowright) -
        Number(!!keys.arrowleft));
    pitch = Math.max(
      -1.35,
      Math.min(
        1.35,
        pitch +
          dt *
            1.45 *
            ((soft ? vertical : 0) +
              Number(!!keys.arrowdown) -
              Number(!!keys.arrowup)),
      ),
    );
  }
  if (W != innerWidth || H != innerHeight) {
    W = cv.width = innerWidth;
    H = cv.height = innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
  }
  c.clearRect(0, 0, W, H);
  c.font = "bold 13px system-ui";
  c.textAlign = "center";
  if (view == "play") {
    let forward = +!!keys.w - +!!keys.s,
      side = +!!keys.d - +!!keys.a;
    if (ride) {
      let motion = vehicleStep(vehicleSpeed, wheelTurn, forward, side, dt);
      vehicleSpeed = motion.speed;
      wheelTurn = motion.steer;
      angle += motion.turn;
    } else if (mode != 1) {
      let heading = isoHeading(forward, side, turn);
      if (heading !== null) angle = heading;
      forward = heading === null ? 0 : 1;
      side = 0;
    }
    if (ride) side = 0;
    let speed = (dt * 0.95) / Math.max(1, hypot(forward, side)),
      step = ride ? vehicleSpeed * dt : speed * forward;
    let p = {
      x: me.x + step * cos(angle) - speed * side * sin(angle),
      y: me.y + step * sin(angle) + speed * side * cos(angle),
    };
    let oldMe = me;
    if (
      !people.some((o) => personBlocksMovement(o, me, p, ride, angle)) &&
      Math.abs(p.x) < 5.65 &&
      Math.abs(p.y) < 5.65 &&
      !g.nodes.some(
        (n) =>
          "HK".includes(n.t) &&
          dist(n, p) < Math.min(dist(n, me), ride ? 0.62 : 0.41),
      )
    )
      me = p;
    if (ride) {
      if (me === oldMe && step) vehicleSpeed = 0;
      wheelSpin += (dist(oldMe, me) * Math.sign(step)) / 0.105;
      Object.assign(van, me, { a: angle });
    }
    phase = step ? phase + dt * 13 : 0;
    near = g.nodes
      .filter((n) => dist(n, me) < 0.77)
      .sort((a, b) => dist(a, me) - dist(b, me))[0];
  }
  walk(dt);
  if (view == "map") map();
  else scene();
  guide();
  let cargo =
    mode == 1 && !ride && doorOpen && nearRear() && view == "play"
      ? cargoTarget()
      : null;
  if (cargo) {
    c.fillStyle = "white";
    c.fillText("E · " + cargoLabel(cargo), W / 2, H / 2 + 25);
  }
  if (mode == 1 && !ride && doorOpen && nearRear() && view == "play") {
    c.fillStyle = "white";
    c.fillText("+", W / 2, H / 2);
  }
  document.querySelector("header").innerHTML =
    "<strong>2Connect</strong>" +
    g.town +
    "　<b>" +
    g.nodes.filter((n) => n.t == "H" && active.has(n.id)).length +
    " / " +
    g.nodes.filter((n) => n.t == "H").length +
    " ház</b>　" +
    (g.progress?.xp || 0) +
    " XP";
  $("tip").innerHTML =
    view == "map"
      ? "Zöld • van jel<br>Piros • szakadás<br>Szürke • nincs jel<br>Kék nyíl • szerelő"
      : (ride ? "Autó" : "Szerelő") +
        "　" +
        ["", "FPS", "Izometrikus"][mode] +
        "<p>" +
        (hand || "Üres kéz") +
        (start ? " • " + start + " → ?" : "") +
        "</p>" +
        (time < until
          ? notice
          : !g.edges.length && !hand
            ? doorOpen && mode == 1 && nearRear()
              ? "Nézz egy tárolóra • E választás"
              : "B az autó hátuljánál • Nyisd ki a rakteret."
            : start
              ? "E • Második vég rögzítése　X • Mégse"
              : hand
                ? "E • Felszerelés a helyszínen"
                : "H • Útmutató és új játék");
  document.querySelector("footer").innerHTML =
    view == "map"
      ? "K központ　 O oszlop　 A akna　 H ház　 M vissza"
      : "<b>" +
        (ride
          ? "F　Kiszállás"
          : (nearRear() && !start
              ? "B　Hátsó ajtó " +
                (doorOpen ? "bezárása　 " : "nyitása　 ") +
                (cargo ? "E　" + cargoLabel(cargo) + "　" : "")
              : "") +
            (dist(me, van) < 0.88 && !start ? "F　Beszállás　 " : "") +
            (start ? "X　Kábel megszakítása　 " : "") +
            (near
              ? "E　" + near.id + (near.box ? "　 T　Kötéstálca" : "")
              : "")) +
        "</b><br>" +
        (mode == 1 && !ride
          ? "W S　Mozgás　 A D　Oldalazás　 " +
            (soft
              ? "Kattintás • megállítás"
              : document.pointerLockElement === cv
                ? "Esc • kurzor"
                : "Kattints középre")
          : ride
            ? "W S　Mozgás　 A D　Kormányzás"
            : "W A S D　Mozgás a képernyő irányában　 ← → Forgatás") +
        "　 V　Nézet　 I　Inventori　 M　Térkép　 H　Menü";
  requestAnimationFrame(frame);
}
