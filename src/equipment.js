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
function inventory() {
  view = "bag";
  panel(
    "Szerelőautó",
    "<p>Kézben • " +
      (hand || "üres") +
      "</p><h3>Kábeldobok · pászma × szálszám</h3>" +
      types
        .map((t, i) =>
          btn(t.join(" × ") + "　(" + g.stock[i] + ")", "take(" + i + ")"),
        )
        .join("") +
      "<h3>Passzív berendezés</h3>" +
      btn("Kötődoboz (" + g.boxes + ")", "take(4)") +
      btn("Visszateszem", "take(-1)") +
      "<h3>Osztók a táskába</h3>" +
      sizes
        .map((s, i) =>
          btn(
            "1:" + s + "　" + g.split[i] + " db → táska " + g.bag[i] + " db",
            "if(g.split[" +
              i +
              "]){g.split[" +
              i +
              "]--;g.bag[" +
              i +
              "]++;save();inventory()}",
          ),
        )
        .join(""),
  );
}
function take(i) {
  if (hand == "Doboz") g.boxes++;
  else if (hand) g.stock[g.tool]++;
  hand = "";
  if (i == 4 && g.boxes) {
    hand = "Doboz";
    g.boxes--;
  } else if (i >= 0 && g.stock[i]) {
    g.tool = i;
    g.stock[i]--;
    hand = "Kábel " + types[i].join("×");
  }
  save();
  hide();
}
function act() {
  if (ride || !near) return;
  let n = near;
  if (hand == "Doboz") {
    if (!"OA".includes(n.t) || n.box)
      return say("Szabad oszlop vagy akna kell.");
    n.box = true;
    hand = "";
    say("Kötődoboz felszerelve");
  } else if (hand) {
    if (!start) {
      if (n.t == "H" || (n.t != "K" && !incoming(n).length))
        return say("A központból vagy betáplált pontból indulj.");
      start = n.id;
    } else {
      if (
        !["KO", "OO", "OA", "AO", "OH", "AH"].includes(node(start).t + n.t) ||
        incoming(n).length
      )
        return say("Másik, szabad végpontot válassz.");
      g.edges.push({ a: start, b: n.id, id: ++g.serial, k: g.tool });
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
      (n.box
        ? btn("Kötéstálca · T", "tray()")
        : "OA".includes(n.t)
          ? "<p>Hozz kötődobozt az autóból.</p>"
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
function repair(id) {
  g.edges.find((e) => e.id == id).bad = false;
  g.repairs++;
  trace();
  save();
  inspect(node(sel));
}
function cut(id) {
  let e = g.edges.find((e) => e.id == id);
  g.stock[e.k]++;
  g.edges = g.edges.filter((a) => a != e);
  for (let n of g.nodes)
    n.links = n.links.filter((l) => !l.some((f) => fib(e).includes(f)));
  trace();
  save();
  inspect(node(sel));
}
