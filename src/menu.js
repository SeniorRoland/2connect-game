import { G } from "./state.js";
import { pick } from "./state.js";
import { fib, trace } from "./network.js";
import { btn, hide, save, say } from "./runtime.js";
import { panel } from "./equipment.js";
import { LEVELS } from "./town.js";
import { hintText, planCost, usedTotals } from "./planner.js";
import { sizes } from "./state.js";
import { winterOn } from "./winter.js";

export function menu() {
  G.view = "menu";
  panel(
    "Terepszolgálat",
    "<p>Izometrikus nézetben gyalog a W/A/S/D a képernyőhöz képest fel, balra, le és jobbra visz, a szerelő a haladás irányába fordul. FPS-ben W/S előre és hátra, A/D oldalazás. Gyalog a Shift lenyomva tartásával futsz. Járműben W/S gáz és fék, A/D kormányzás. Az autó fokozatosan gyorsul és fékez, állva nem fordul; kiszállás előtt állj meg. FPS-ben kattints a pályára az egér rögzítéséhez, Esc feloldja; nyitott panelnél vagy térképnél az Esc csak bezárja azt, és a rögzítés magától visszaáll. K teljes képernyő (ki és be, az ikonsorból is): benne az egér mozgása nyers, az operációs rendszer gyorsítása nélkül; Chrome-ban és Edge-ben a rövid Esc a játéké (panelt zár, az egér rögzítve marad), az egeret és a teljes képernyőt a nyomva tartott Esc engedi el. Firefoxban és Safariban az Esc a megszokott módon kilép. F beszállás vagy kiszállás. Az autó mögött B nyitja vagy zárja a hátsó ajtót. FPS-ben nézz egy tárolóra és E-vel válassz, izometrikus nézetben a teljes raktárpanel nyílik meg. I az inventori. Az E nyomva tartása gyorsmenüt (radiális menüt) nyit: benne a kézbe vehető kábelek és a kötődoboz, a kéz ürítése és a közeli pont funkciói (kezelés, kötéstálca, kábeltörlés, doboz leszerelése); egérmozgással vagy WASD-vel választasz, kattintással vagy E-vel veszed, Esc bezárja. V kamera. Izometrikus nézetben ← → negyed fordulat áttűnéssel, középső egérgombbal húzva szabad forgatás; bal gombbal húzással körülnézhetsz, a nézet pár másodperc múlva visszatér; görgő vagy + / − / 0 nagyítás. FPS-ben a nyilakkal is nézelődhetsz. M térkép. H a jobb alsó sarokban a helyzethez illő billentyűket mutató súgót kapcsolja ki és be, O ezt a menüt nyitja. Az alsó sávban és a súgóban a billentyűk ikonként látszanak: betűs billentyűsapka, nyomva tartásnál körülötte nyitott, körbefutó nyíl, egérnél a használt gomb telített. N némítja a hangot, a hangerőt lent állíthatod. A nézetváltás, a hang, a súgó, a térkép és a teljes képernyő a jobb felső ikonsorból is kapcsolható; a játék üzenetei felül középen jelennek meg, a kézben levő eszköz bal felül, a pontszám alatt látszik. Decemberben karácsonyi a település (hó, lábnyomok, varjak, a főtéren karácsonyfa, árusok és sok járókelő, a jeles légkábeleken színes izzók, és időnként átrepül a télapó szánja); lent a Témánál ez állandóra be- vagy kikapcsolható, a játékmenet nem változik.</p><p>A nyitott raktérből vegyél fel kábelt, majd I-vel válaszd ki. E a KP központnál és E egy oszlopnál vagy aknánál. X vagy az inventori megszakításgombja visszavonja az első rögzítést, a kábel megmarad. Betáplált aknából másik szabad aknába is építhetsz; a fedélen sárga jel mutatja a föld alatti kábel irányát. A kötődobozt is az inventoriból választod, E-vel szereled fel. Egy további kábellel érd el a házat: a házra automatikusan lakáselosztó doboz kerül, a kábel 1–N. szála az 1–N. lakásé. Aztán T az oszlopnál, és köss a bekötőkábel első szálaira. A kattintás a kézben levő eszközt használja, az E kézben levő eszközzel a pont kezelését nyitja (jel, kábelek, törlés, javítás); az alsó sáv kiírja, mit csinál. A kötéstálcában az inventoriban lévő PLC vagy FBT osztó szálhoz illeszthető; legfeljebb két szint építhető. Javításhoz és kábeltörléshez nyomj E-t a pontnál: a fejléc mutatja, van-e jel, és ikonnal nyitja a kötéstálcát; a kábellistában minden kábel típusikonnal és iránnyal (honnan → hova) szerepel, a kuka ikon megerősítés után törli a kábelt, és mindkét végén megszünteti a szálkötéseit.</p>" +
      btn("Hiba szimulálása", "fault") +
      `<hr><label>Hangerő <input type=range min=0 max=100 step=5 value=${Math.round(G.sound.vol * 100)} data-change=setVolume></label> ${G.sound.muted ? "(némítva, N)" : "(N némít)"}` +
      `<br><label>Téma <select data-change=setTheme>${[
        ["auto", "Automatikus (decemberben karácsony)"],
        ["on", "Mindig karácsony"],
        ["off", "Soha"],
      ]
        .map(
          ([v, t]) =>
            `<option value=${v}${G.theme == v ? " selected" : ""}>${t}</option>`,
        )
        .join("")}</select></label> ${winterOn() ? "(most havas)" : ""}` +
      "<hr>" +
      btn("Új játék…", "toStart") +
      " <small>a kezdőképernyőn választhatsz szintet</small>",
  );
}
export function fault() {
  let pool = G.g.edges.filter(
    (e) => !e.bad && fib(e).some((f) => G.live.has(f)),
  );
  if (pool.length) {
    pick(pool).bad = true;
    trace();
    save();
    hide();
    G.view = "map";
  } else say("Nincs aktív szakasz");
}

const escapeHtml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const CABLES = ["1×1", "1×4", "2×6", "4×6"];
// Anyagmérleg-táblázat: tétel, referenciaterv, beépítve.
function balance() {
  const plan = G.g.plan.totals,
    used = usedTotals(G.g),
    rows = [
      ...CABLES.map((name, k) => [
        name + " kábel",
        plan.cables[k],
        used.cables[k],
      ]),
      ["Kötődoboz", plan.boxes, used.boxes],
      ...sizes.map((s, i) => [
        "1:" + s + " osztó",
        plan.split[i],
        used.split[i],
      ]),
    ].filter(([, p, u]) => p || u);
  return (
    "<table><tr><th>Tétel</th><th>Terv</th><th>Saját</th></tr>" +
    rows
      .map(
        ([name, p, u]) => `<tr><td>${name}</td><td>${p}</td><td>${u}</td></tr>`,
      )
      .join("") +
    "</table>"
  );
}
// A játékos hálózatának költsége a terv költségképletével.
function ownCost() {
  const sp = {};
  for (const n of G.g.nodes)
    if (n.sp?.length) sp[n.id] = n.sp.map((size) => ({ size, level: 1 }));
  return planCost(G.g, {
    edges: G.g.edges,
    boxes: G.g.nodes
      .filter((n) => "OA".includes(n.t) && n.box)
      .map((n) => n.id),
    splitters: sp,
  });
}
// A játékos költsége a referenciaterv %-ában (egészre kerekítve).
export const costPercent = () =>
  Math.round((100 * ownCost()) / (G.g.plan?.cost || 1));
export function winPanel() {
  const level = LEVELS[G.g.difficulty]?.name || "Szabad játék",
    percent = costPercent();
  panel(
    "Minden ház bekötve!",
    `<p>${escapeHtml(G.g.town)} · ${level} · ${G.g.progress?.xp || 0} XP</p>` +
      `<p>Költséged a referenciaterv ${percent}%-a.</p>` +
      balance() +
      btn("Referenciaterv a térképen", "showPlanMap") +
      btn("Új játék", "toStart") +
      btn("Tovább építek", "keepBuilding"),
  );
}
export function hintPanel() {
  panel(
    "Tipp",
    hintText(G.g)
      .map((line) => "<p>" + escapeHtml(line) + "</p>")
      .join(""),
  );
}
