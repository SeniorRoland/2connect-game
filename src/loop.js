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
    wheelTurn = ride ? side * 0.48 : 0;
    if (ride || mode != 1) {
      angle += side * dt * 2;
      side = 0;
    }
    let speed = (dt * (ride ? 2.45 : 0.95)) / Math.max(1, hypot(forward, side)),
      step = speed * forward;
    let p = {
      x: me.x + step * cos(angle) - speed * side * sin(angle),
      y: me.y + step * sin(angle) + speed * side * cos(angle),
    };
    let oldMe = me;
    if (
      !people.some(
        (o) => dist(o, p) < Math.min(dist(o, me), ride ? 0.54 : 0.25),
      ) &&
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
      wheelSpin += dist(oldMe, me) * Math.sign(forward) / 0.105;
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
  document.querySelector("header").innerHTML =
    "<strong>2Connect</strong>" +
    g.town +
    "　<b>" +
    g.nodes.filter((n) => n.t == "H" && active.has(n.id)).length +
    " / " +
    g.nodes.filter((n) => n.t == "H").length +
    " ház</b>";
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
            ? "B az autó hátuljánál • Nyisd ki a rakteret."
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
              ? "B　Hátsó ajtó " + (doorOpen ? "bezárása　 " : "nyitása　 ")
              : "") +
            (dist(me, van) < 0.88 && !start ? "F　Beszállás　 " : "") +
            (near
              ? "E　" + near.id + (near.box ? "　 T　Kötéstálca" : "")
              : "")) +
        "</b><br>W S　Mozgás　 A D　" +
        (mode == 1 && !ride
          ? "Oldalazás　 " +
            (soft
              ? "Kattintás • megállítás"
              : document.pointerLockElement === cv
                ? "Esc • kurzor"
                : "Kattints középre")
          : ride
            ? "Kormányzás"
            : "Fordulás　 ← → Forgatás") +
        "　 V　Nézet　 I　Inventori　 M　Térkép　 H　Menü";
  requestAnimationFrame(frame);
}
