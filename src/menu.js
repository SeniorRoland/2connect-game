function menu() {
  view = "menu";
  panel(
    "Terepszolgálat",
    "<p>W/S előre és hátra, A/D gyalogos FPS-ben oldalazás, egyébként fordulás. FPS-ben kattints a pályára az egér rögzítéséhez, Esc feloldja. Újabb kattintással visszatérhetsz az egérvezérléshez. F beszállás vagy kiszállás. B felszerelés az autónál. V kamera, izometrikus nézetben ← → forgatás 90°-kal, FPS-ben a nyilakkal is nézelődhetsz, görgő nagyítás, M térkép.</p><p>Vegyél ki kábelt, majd E a K központnál és E egy oszlopnál. X visszavonja az első rögzítést. A dobozt is E-vel szereled fel. Egy további kábellel érd el a házat, aztán T az oszlopnál. Javításhoz üres kézzel nyomj E-t.</p>" +
      btn("Hiba szimulálása", "fault()") +
      "<hr>Új játék felülírja a mentést <input id=count type=number min=1 max=20 value=8>" +
      btn(
        "Újrakezdés",
        "fresh(Math.min(20,Math.max(1,Math.floor(+$('count').value||8))));g.boxes=24;save()",
      ),
  );
}
function fault() {
  let pool = g.edges.filter((e) => !e.bad && fib(e).some((f) => live.has(f)));
  if (pool.length) {
    pick(pool).bad = true;
    trace();
    save();
    hide();
    view = "map";
  } else say("Nincs aktív szakasz");
}
