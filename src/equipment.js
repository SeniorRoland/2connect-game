function panel(title, body) {
  keys = {};
  ui.hidden = false;
  ui.innerHTML =
    '<div style="float:right">' +
    btn("Bezárás · Esc", "hide()") +
    "</div><h2>" +
    title +
    "</h2>" +
    body;
}
function ensureInventory() {
  if (!g.carried) {
    g.carried = {
      cables: types.map(() => 0),
      boxes: boxTypes.map(() => 0),
      splitters: splitterTypes.map(() => sizes.map(() => 0)),
    };
    if (hand == "Doboz") g.carried.boxes[0]++;
    else if (hand && types[g.tool]) g.carried.cables[g.tool]++;
    sizes.forEach((s, i) => (g.carried.splitters[0][i] = g.bag?.[i] || 0));
  }
  if (!g.splitFBT) g.splitFBT = [14, 10, 6];
}
function nearRear() {
  let dx = me.x - van.x,
    dy = me.y - van.y,
    forward = dx * Math.cos(van.a) + dy * Math.sin(van.a),
    sideways = -dx * Math.sin(van.a) + dy * Math.cos(van.a);
  return forward < -0.32 && forward > -1.05 && Math.abs(sideways) < 0.55;
}
let cargoSection = null;
function openCargo() {
  if (ride || start || !nearRear())
    return say("Állj az autó hátsó ajtajához gyalog.");
  doorOpen = !doorOpen;
  cargoSection = null;
  if (doorOpen && mode == 2) inventory();
  else if (doorOpen) say("Nézz egy feliratozott tárolóra, majd nyomj E-t.");
  else say("A hátsó ajtó bezárva.");
}
function transfer(kind, i, tech, direction) {
  if (start) return say("Előbb fejezd be vagy vond vissza a kábelt.");
  if (ride || !doorOpen || !nearRear())
    return say("A pakoláshoz nyisd ki a hátsó ajtót, és állj mögé.");
  ensureInventory();
  let stock, carried;
  if (kind == "cable" && types[i]) {
    stock = g.stock;
    carried = g.carried.cables;
  } else if (kind == "box" && i == 0) {
    if (direction == 1 && g.boxes > 0) {
      g.boxes--;
      g.carried.boxes[0]++;
    } else if (direction == -1 && g.carried.boxes[0] > 0) {
      g.boxes++;
      g.carried.boxes[0]--;
      if (!g.carried.boxes[0] && hand == "Doboz") hand = "";
    } else return say("Nincs áthelyezhető kötődoboz.");
    save();
    return inventory();
  } else if (kind == "splitter" && sizes[i] && splitterTypes[tech]) {
    stock = tech == 0 ? g.split : g.splitFBT;
    carried = g.carried.splitters[tech];
  } else return say("Ismeretlen felszerelés.");
  let source = direction == 1 ? stock : carried,
    destination = direction == 1 ? carried : stock;
  if (!source[i]) return say("Nincs áthelyezhető felszerelés.");
  source[i]--;
  destination[i]++;
  if (kind == "cable" && !carried[i] && hand && hand != "Doboz" && g.tool == i)
    hand = "";
  save();
  inventory();
}
function inventory(section = cargoSection) {
  if (ride || !doorOpen || !nearRear())
    return say("A raktérhez nyisd ki a hátsó ajtót, és állj mögé.");
  cargoSection = section;
  ensureInventory();
  view = "bag";
  let row = (name, stock, carried, kind, i, tech = 0) =>
    "<p>" +
    name +
    " · autó: " +
    stock +
    " · inventori: " +
    carried +
    btn("Felvesz", "transfer('" + kind + "'," + i + "," + tech + ",1)") +
    btn("Visszatesz", "transfer('" + kind + "'," + i + "," + tech + ",-1)") +
    "</p>";
  panel(
    section
      ? cargoLabel(section) + " · raktér és inventori"
      : "Nyitott hátsó raktér és inventori",
    '<div class="cargo-display" aria-label="A raktér tartalma">' +
      '<div><span class="cargo-icon">◉</span><b>Kábeldobok</b><br>' +
      g.stock.reduce((a, b) => a + b, 0) +
      ' db</div><div><span class="cargo-icon">▣</span><b>Kötődobozok</b><br>' +
      g.boxes +
      ' db</div><div><span class="cargo-icon">⑂</span><b>Osztók</b><br>' +
      [...g.split, ...g.splitFBT].reduce((a, b) => a + b, 0) +
      " db</div></div>" +
      "<p>Több felszerelést is felvehetsz. Kiválasztás: I.</p>" +
      (!section || section == "cable"
        ? "<h3>Kábelek</h3>" +
          types
            .map((t, i) =>
              row(t.join(" × "), g.stock[i], g.carried.cables[i], "cable", i),
            )
            .join("")
        : "") +
      (!section || section == "box"
        ? "<h3>Passzív berendezések</h3>" +
          row(boxTypes[0], g.boxes, g.carried.boxes[0], "box", 0)
        : "") +
      (!section || section == "splitter"
        ? "<h3>Osztók</h3>" +
          splitterTypes
            .map((tech, t) =>
              sizes
                .map((s, i) =>
                  row(
                    tech + " 1:" + s,
                    (t == 0 ? g.split : g.splitFBT)[i],
                    g.carried.splitters[t][i],
                    "splitter",
                    i,
                    t,
                  ),
                )
                .join(""),
            )
            .join("")
        : "") +
      btn("Inventori megtekintése · I", "showCarried()"),
  );
}
function showCarried() {
  ensureInventory();
  view = "inventory";
  let cableButtons = types
    .map((t, i) =>
      g.carried.cables[i]
        ? btn(
            "Kábel " + t.join(" × ") + " · " + g.carried.cables[i] + " db",
            "equip('cable'," + i + ")",
          )
        : "",
    )
    .join("");
  let boxButtons = boxTypes
    .map((name, i) =>
      g.carried.boxes[i]
        ? btn(
            name + " · " + g.carried.boxes[i] + " db",
            "equip('box'," + i + ")",
          )
        : "",
    )
    .join("");
  let splitters = splitterTypes
    .map((tech, t) =>
      sizes
        .map(
          (size, i) =>
            "<p>" +
            tech +
            " 1:" +
            size +
            " · " +
            g.carried.splitters[t][i] +
            " db</p>",
        )
        .join(""),
    )
    .join("");
  panel(
    "Inventori",
    "<p>Kiválasztva: " +
      (hand || "semmi") +
      "</p>" +
      (start
        ? btn("Kábel lehelyezésének megszakítása · X", "cancelCable()")
        : "") +
      "<h3>Kábelek</h3>" +
      (cableButtons || "<p>Nincs kábel.</p>") +
      "<h3>Passzív berendezések</h3>" +
      (boxButtons || "<p>Nincs passzív berendezés.</p>") +
      "<h3>Osztók</h3>" +
      splitters +
      btn("Kiválasztás megszüntetése", "equip('none',0)"),
  );
}
function cancelCable() {
  if (!start) return;
  start = null;
  save();
  hide();
  say("Kábellehelyezés megszakítva; a kábel az inventoriban maradt.");
}
function equip(kind, i) {
  if (start) return say("Előbb fejezd be vagy vond vissza a kábelt.");
  ensureInventory();
  if (kind == "cable" && g.carried.cables[i] > 0 && types[i]) {
    g.tool = i;
    hand = "Kábel " + types[i].join("×");
  } else if (kind == "box" && i == 0 && g.carried.boxes[i] > 0) hand = "Doboz";
  else if (kind == "none") hand = "";
  else return say("Ez a felszerelés nincs az inventoriban.");
  save();
  hide();
}
function take(i) {
  if (i == -1) return equip("none", 0);
  let kind = i == 4 ? "box" : "cable",
    index = i == 4 ? 0 : i;
  transfer(kind, index, 0, 1);
  equip(kind, index);
}
function act() {
  if (ride || !near) return;
  ensureInventory();
  let n = near;
  if (hand == "Doboz") {
    if (!"OA".includes(n.t) || n.box)
      return say("Szabad oszlop vagy akna kell.");
    if (!g.carried.boxes[0]) return say("Nincs kötődoboz az inventoriban.");
    n.box = true;
    n.boxType = "Kötődoboz";
    g.carried.boxes[0]--;
    hand = "";
    say("Kötődoboz felszerelve");
  } else if (hand) {
    if (!start) {
      if (n.t == "H" || (n.t != "K" && !incoming(n).length))
        return say("A központból vagy betáplált pontból indulj.");
      start = n.id;
      say("Első vég rögzítve. X: lehelyezés megszakítása.");
    } else {
      if (
        !["KO", "OO", "OA", "AO", "AA", "OH", "AH"].includes(
          node(start).t + n.t,
        ) ||
        incoming(n).length
      )
        return say("Másik, szabad végpontot válassz.");
      if (!g.carried.cables[g.tool])
        return say("Nincs kiválasztott kábel az inventoriban.");
      if (n.t == "H" && types[g.tool][0] * types[g.tool][1] < apartmentCount(n))
        return say(
          "Ehhez a házhoz legalább " +
            apartmentCount(n) +
            " szálas bekötőkábel szükséges.",
        );
      g.edges.push({ a: start, b: n.id, id: ++g.serial, k: g.tool });
      g.carried.cables[g.tool]--;
      hand = "";
      start = null;
      say("Kábel rögzítve");
    }
  } else inspect(n);
  trace();
  save();
}
function inspect(n) {
  sel = n.id;
  view = "node";
  panel(
    "Hálózati pont · " + sel,
    (active.has(sel) ? "● Van jel" : "Nincs jel") +
      (n.t == "H" && apartmentCount(n) > 1
        ? "<p>" +
          apartmentCount(n) +
          " lakás · " +
          receivedFibers(n).length +
          " / " +
          apartmentCount(n) +
          " szükséges szálon van jel</p>"
        : "") +
      (n.box
        ? "<p>" +
          (n.boxType || "Kötődoboz") +
          "</p>" +
          btn("Kötéstálca · T", "tray()")
        : "OA".includes(n.t)
          ? "<p>Hozz kötődobozt az autóból.</p>"
          : "") +
      btn("Felszerelés kiválasztása · I", "showCarried()") +
      (!start && !hand
        ? "<h3>Használat az inventoriból</h3>" +
          types
            .map((t, i) =>
              g.carried.cables[i]
                ? btn(
                    "Kábel " +
                      t.join(" × ") +
                      " indítása (" +
                      g.carried.cables[i] +
                      ")",
                    "equipAndAct('cable'," + i + ")",
                  )
                : "",
            )
            .join("") +
          (!n.box && "OA".includes(n.t) && g.carried.boxes[0]
            ? btn(
                "Kötődoboz felszerelése (" + g.carried.boxes[0] + ")",
                "equipAndAct('box',0)",
              )
            : "")
        : "") +
      [...incoming(n), ...out(n)]
        .map(
          (e) =>
            "<p>C" +
            e.id +
            "　" +
            e.a +
            " → " +
            e.b +
            "　" +
            types[e.k].join("×") +
            (e.bad ? btn("Szakadás javítása", "repair(" + e.id + ")") : "") +
            (!out(node(e.b)).length ? btn("Bontás", "cut(" + e.id + ")") : "") +
            "</p>",
        )
        .join(""),
  );
}
function equipAndAct(kind, i) {
  equip(kind, i);
  if (hand) act();
}
function repair(id) {
  g.edges.find((e) => e.id == id).bad = false;
  g.repairs++;
  trace();
  save();
  inspect(node(sel));
}
function cut(id) {
  let e = g.edges.find((e) => e.id == id);
  let fibers = fib(e);
  g.stock[e.k]++;
  g.edges = g.edges.filter((a) => a != e);
  for (let n of g.nodes) {
    let roots = n.links
      .filter((l) => fibers.includes(l[0]) && /^D\d+$/.test(l[1]))
      .map((l) => l[1]);
    for (let root of roots) detachSplitter(n, root);
    if (
      n.links.some((l) => l.some((f) => fibers.includes(f))) ||
      roots.length
    ) {
      n.links = n.links.filter((l) => !l.some((f) => fibers.includes(f)));
      n.history = [];
    }
  }
  trace();
  save();
  inspect(node(sel));
}
