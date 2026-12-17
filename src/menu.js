function menu() {
  view = "menu";
  panel(
    "Terepszolgálat",
    "<p>W/S előre és hátra, A/D gyalogos FPS-ben oldalazás, járműben kormányzás. Az autó fokozatosan gyorsul és fékez, állva nem fordul; kiszállás előtt állj meg. FPS-ben kattints a pályára az egér rögzítéséhez, Esc feloldja. F beszállás vagy kiszállás. Az autó mögött B nyitja vagy zárja a hátsó ajtót. FPS-ben nézz egy tárolóra és E-vel válassz, izometrikus nézetben a teljes raktárpanel nyílik meg. I az inventori. V kamera, izometrikus nézetben ← → forgatás, FPS-ben a nyilakkal is nézelődhetsz, görgő nagyítás, M térkép.</p><p>A nyitott raktérből vegyél fel kábelt, majd I-vel válaszd ki. E a K központnál és E egy oszlopnál. X vagy az inventori megszakításgombja visszavonja az első rögzítést, a kábel megmarad. Betáplált aknából másik szabad aknába is építhetsz; a fedélen sárga jel mutatja a föld alatti kábel irányát. A kötődobozt is az inventoriból választod, E-vel szereled fel. Egy további kábellel érd el a házat, aztán T az oszlopnál. A kötéstálcában az inventoriban lévő PLC vagy FBT osztó szálhoz illeszthető; legfeljebb két szint építhető. Javításhoz üres kézzel nyomj E-t.</p>" +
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
