# Kezdőképernyő, eredmények, kompakt inventori, radiális menü – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Cél:** belépő kezdőképernyő (szint, folytatás, eredmények), kompaktabb inventori látható kijelöléssel, és a hosszan nyomott E-re nyíló radiális menü.

**Felépítés:**
- A logika tiszta függvényekben van, Node-tesztelhetően:
  - `src/start.js`: eredmények, folytatási adatok;
  - `src/radial.js`: cikklista, szögből index, E-időzítés.
- A DOM-réteg és az eseménykezelés `setup…` függvényekben él, ezeket a main.js hívja.
- A kezdőképernyő `G.view = "start"` nézet. A ciklus ilyenkor csak az égboltot rajzolja.

**Technológia:** Vite 8, Three.js 0.187.0, node:test, playwright-core (tests/browser.mjs).

**Spec:** docs/superpowers/specs/2026-12-21-kezdokepernyo-inventori-radialis-design.md

## Globális megkötések

**Felület és kód:**
- Magyar felület. A panelgombok `btn(felirat, művelet, ...args)` alakúak, az új műveletek az `actions` térképbe kerülnek (src/actions.js). Szöveges onclick nincs.
- A megosztott állapot a `G`-n van. Mellékhatás csak a main.js-ből hívott `setup…` függvényben lehet. Új modul a `window.__game` fogantyúba is bekerül.
- A felhasználótól vagy a mentésből jövő szöveget (település neve az eredménytáblán) `escapeHtml`-lel vagy textContenttel kell megjeleníteni.

**Mentés:**
- A field3 szerkezete csak az opcionális `g.playMs` mezővel bővül.
- A régi mentés betöltése változatlan, ezt regressziós teszt védi.
- Az eredmények kulcsa `2connect.eredmenyek`, legfeljebb 10 rekord, a legújabb elöl.

**Billentyűk:**
- A rövid E küszöbe 300 ms.
- A WASD a gyűrűben: W előző, S következő, A az óramutatóval ellentétesen, D az óramutató szerint.

**Munkarend:**
- Kézi próba csak a http://localhost:5173 címen.
- A böngészőteszt: `timeout 590 node tests/browser.mjs > <scratchpad>/browser.log 2>&1; echo $?`. Közben ne legyen nyitva előnézeti lap.
- Minden ág végén zöld legyen az `npm test`, az `npm run build` és a böngészőteszt, utána commit.

## Ellenőrzési fókusz

1. **Sérült vagy idegen `2connect.eredmenyek` érték** (nem JSON, nem tömb): üres tábla, nincs kivétel. Teszt: 1. feladat.
2. **Kivételt dobó localStorage** (beágyazott oldal): a kezdőképernyő akkor is megjelenik, és indítható. Teszt: 1. feladat (`readResults` dobó tárolóval).
3. **Kész (`won`) régi mentés:** betölt kezdőképernyő nélkül, és a győzelmi panel nem ugrik fel újra, rekord sem íródik. Teszt: 2. feladat, böngésző.
4. **A gyűrű helyzeti funkciója csak akkor jelenik meg, ha végrehajtható:** autóban nincs gyűrű, kábellehelyezés közben nincs „Kéz üres”. Teszt: 4. feladat.
5. **E nyomva tartása, miközben panel nyílik vagy az ablak elveszti a fókuszt:** se a gyűrű, se a rövid művelet ne induljon. Teszt: 4. feladat (`pressE`/`releaseE`, `cancelE`).

---

## 1. ág: `feature/kezdokepernyo` (már létezik, a terv commitja rajta van)

### 1. feladat: Eredmények és folytatási adatok (src/start.js, logika)

**Fájlok:**
- Létrehozandó: `src/start.js`
- Teszt: `tests/start.test.mjs`

**Interfészek:**
- Ezt adja (a lenti függvények mind `src/start.js`-ből exportálva):
  - `RESULTS_KEY = "2connect.eredmenyek"`
  - `readResults(store = globalThis.localStorage) -> Array<Result>`: hibánál `[]`.
  - `addResult(list, result) -> Array<Result>`: elöl beszúr, legfeljebb 10, nem módosítja a bemenetet.
  - `writeResults(list, store)`: hibát elnyel.
  - `Result = { date: ISO-string, level: "easy"|"normal"|"hard"|null, town: string, xp: number, percent: number, playMs: number|null }`
  - `bestByLevel(list) -> { [level]: index }`: szintenként a legkisebb `percent` indexe, holtversenyben a régebbi.
  - `resumeInfo(saved) -> null | { town, level, active, total, xp }`: `null`, ha nincs mentés, ha nem értelmezhető, vagy ha `g.won`. Az `active` a mentésből számolt aktív házszám (a `trace` után számolva, a hívó adja át: `resumeInfo(saved, activeCount)`).
  - `formatTime(ms) -> "12:05" | "1:02:03" | "–"`

- [ ] **1. lépés: a teszt megírása** (`tests/start.test.mjs`). Esetek:
  - `addResult` 11. elemnél 10-et ad vissza, és a legújabb van elöl;
  - `readResults` a `"x{"`, a `"{}"` és a dobó store értékre `[]`-t ad;
  - `bestByLevel([{level:"easy",percent:120},{level:"easy",percent:105},{level:"hard",percent:130}])` eredménye `{easy:1, hard:2}`;
  - `resumeInfo({g:{won:true}})` eredménye `null`; `resumeInfo({g:{town:"Alsó",difficulty:"normal",nodes:[{t:"H"},{t:"H"}],progress:{xp:40}}}, 1)` eredménye `{town:"Alsó",level:"normal",active:1,total:2,xp:40}`;
  - `formatTime(null)` → `"–"`, `formatTime(725000)` → `"12:05"`, `formatTime(3723000)` → `"1:02:03"`.
- [ ] **2. lépés:** `node --test tests/start.test.mjs` → FAIL (a modul hiányzik).
- [ ] **3. lépés:** a függvények megírása. Csak tiszta függvények, DOM nélkül.
- [ ] **4. lépés:** a teszt PASS.

### 2. feladat: Kezdőképernyő, indulási folyamat, rekord győzelemkor

**Fájlok:**
- Módosítandó:
  - `src/main.js`: a betöltés átszervezése;
  - `src/loop.js`: a `start` nézet;
  - `src/menu.js`: az „Új játék” a kezdőképernyőre visz;
  - `src/actions.js`;
  - `src/start.js`: `startScreen()` és `setupStart()`;
  - `index.html` / `src/style.css`: `#start` réteg;
  - `src/help.js`;
  - `tests/browser.mjs`.
- Teszt: `tests/start.test.mjs`, és a böngészőteszt egy új szakasza.

**Interfészek:**
- Ezt használja: az 1. feladat függvényeit; a `freshLevel(level)` (town.js), a `save()`, `hide()` és `init()` (runtime.js), a `winPanel` (menu.js) függvényeket.
- Ezt adja:
  - `loadSaved(json) -> boolean` a main.js-ből src/start.js-be áthelyezve: a mostani try-ág törzse (migrateIds … trace, hide), siker esetén `true`;
  - `startScreen()`: `G.view = "start"`, az `#start` réteg kitöltése;
  - `actions.startGame(level)`: félbehagyott mentésnél előbb `actions.confirmNew(level)` megerősítést kér, utána `freshLevel(level); init()` és `G.mode = 1`;
  - `actions.resumeGame()`;
  - `actions.toStart()`: az O menü gombja;
  - `G.g.playMs`: a ciklus `G.view == "play"` alatt `dt*1000`-rel növeli;
  - `recordWin()`: a `G.onWin`-ből egyszer hívódik, `percent` a menu.js `ownCost`/plan arányából (exportálja `costPercent()` néven).

- [ ] **1. lépés: a teszt megírása** (Node). Esetek:
  - a `costPercent()` a menu.js-ből exportálva egy kis `G.g`-n a várt %-ot adja;
  - a `recordWin()` egy memóriabeli store-ba egy rekordot ír a `G.g`-ből (szint, település, XP, percent, `playMs`);
  - a második hívás nem ír újra (őr: `G.g.recorded = true`).
- [ ] **2. lépés:** a teszt FAIL.
- [ ] **3. lépés: indulás** a main.js-ben, a startRenderer, az égbolt és a csillagok felállítása után:
  - ha `loadSaved(localStorage.field3)` sikeres, a mentés nem `won`, és a `resumeInfo` értéke nem null: kezdőképernyő a „Folytatás” kártyával (a pálya már betöltve, de a ciklus nem rajzolja);
  - ha a mentés `won`: azonnal játék, a mostani viselkedés;
  - egyébként `G.g` üres marad, és a kezdőképernyő nyílik;
  - a `setInterval(save)` és a `save()` ne írjon, amíg nincs `G.g`.
- [ ] **4. lépés: ciklus** (loop.js `frame`): ha `G.view == "start"`, a vászonméret igazítása, az égbolt és a csillagok renderelése, a fejléc, a lábléc és a súgó elrejtése, aztán return. A település-rajz (`scene`) és a `G.g` olvasása ilyenkor nem futhat.
- [ ] **5. lépés: látvány** (`#start` réteg az index.html-ben, a stílus a style.css-ben):
  - középen áttetsző sötétkék kártya, „2Connect” cím és alcím: „Optikai hálózatépítő terepszolgálat”;
  - a cím alatt animált, fénylő szálcsík (CSS gradient és keyframes);
  - Folytatás-kártya (ha van);
  - három szintkártya: név, házszám, tartalék anyag a LEVELS-ből;
  - eredménytábla: Dátum, Szint, Település, XP, Költség %, Idő; a legjobb sor kiemelve; üresen: „Még nincs befejezett játék.”;
  - a gombok a `btn(...)` alakkal készülnek, és a réteg a `setupActions` delegálását kapja (`setupStart` hívja a `setupActions(startRoot)`-ot).
- [ ] **6. lépés: menü és győzelem.**
  - O menü: a három nehézséggomb helyére egy `btn("Új játék…", "toStart")` kerül.
  - A győzelmi panel „Új játék” gombja is `toStart`.
  - A `G.onWin` hívja a `recordWin()`-t.
  - A súgóban (help.js) és a kézikönyvben a kezdőképernyő megemlítése.
- [ ] **7. lépés: böngészőteszt** a tests/browser.mjs elején, új szakaszként, külön üres localStorage-ú lappal. Esetek:
  - (a) mentés nélkül `G.view == "start"`, a `G.g` undefined, a `#start` látható, nincs pageerror;
  - (b) a „Normál” kattintására `G.g.difficulty == "normal"`, a `G.view == "play"`, a field3 megírva;
  - (c) újratöltés után a „Folytatás” kártya látszik, és kattintásra ugyanaz a település tér vissza;
  - (d) `won` mentéssel újratöltve azonnal játék, és a `2connect.eredmenyek` nem változik;
  - (e) a régi mintamentés (tests/fixtures) betölthető, és Folytatásként jelenik meg.

  A meglévő fő lap a régi viselkedés szerint induljon: `addInitScript`-ben előre beírt Normál mentéssel, vagy a teszt elején `startGame("normal")` hívással.
- [ ] **8. lépés:** `npm test`, `npm run build` és a böngészőteszt zöld. Kézi próba a localhost:5173-on: üres kezdés, folytatás, új játék megerősítése, kész játék.
- [ ] **9. lépés: dokumentáció és commit.**
  - JATEK.md: kezdőképernyő, eredmények.
  - ARCHITEKTURA.md: start.js, `start` nézet, eredménykulcs, `playMs`.
  - FEJLESZTES.md: a tesztmátrix új sorai.
  - Commit.

## 2. ág: `feature/inventori-kompakt` (az 1. ágból)

### 3. feladat: Kompakt inventori kijelöléssel és kézjelvénnyel

**Fájlok:**
- Módosítandó: `src/equipment.js` (`showCarried`, `slotHtml`), `src/actions.js`, `src/style.css`, `src/loop.js` (fejléc kézikon), `tests/browser.mjs`.
- Teszt: `tests/slots.test.mjs` vagy új `tests/inventory.test.mjs`, ha a meglévő mintájához illik.

**Interfészek:**
- Ezt adja:
  - `slotHtml(s, from, { selected, inHand, dbl, extra })`: az `inHand` a „kézben” jelvényt és a `.in-hand` osztályt adja, a `selected` a `.selected` keretet;
  - `actions.selectSlot(kind, i, tech, e, el)`: egyszeres kattintás, `G.invSel = code`, a panel újrarajzolása nélkül csak az osztályt cseréli;
  - a slotok `data-action="selectSlot"` és `data-dbl="equip"` attribútumot kapnak;
  - a panel `ui.classList.add("compact")`.

- [ ] **1. lépés: a teszt megírása** (Node, dom-shim, a `showCarried()` utáni `ui.innerHTML` vizsgálata). Esetek:
  - kézben lévő 1×4 kábelnél a slot `in-hand` osztályt és „kézben” jelvényt kap;
  - `G.invSel` egyezésnél `selected` osztály;
  - a fejléc nem tartalmazza a régi „Kézben: …” `<p>`-t, helyette a kézikon és a név egy `.hand-now` elemben;
  - osztóslotnál nincs `data-dbl`.
- [ ] **2. lépés:** a teszt FAIL.
- [ ] **3. lépés: megvalósítás.**
  - CSS `aside.compact`: szélesség ~ 4 slot × 56 px, kisebb belső margó, a magyarázó szöveg egy rövid sorra rövidül („Kattintás: kijelölés · dupla kattintás: kézbe”).
  - A dupla kattintás az `equip`-et hívja, ez már bezár (`hide`). Ezt a teszt rögzíti.
- [ ] **4. lépés: böngészőteszt.**
  - Az I nyitása után a panel szélessége legfeljebb 320 px, a 800×600-as lapon.
  - Kattintásra a slot `.selected` lesz.
  - Dupla kattintásra a `G.hand` változik, és az `ui.hidden` igaz.
- [ ] **5. lépés:** a tesztek, a build és a böngészőteszt zöld. Kézi próba a localhost:5173-on mindkét nézetben.
- [ ] **6. lépés: dokumentáció és commit.**
  - JATEK.md: az inventori kezelése.
  - A H súgó szövege, ha változik.
  - FEJLESZTES.md.
  - Commit.

## 3. ág: `feature/radialis-menu` (a 2. ágból)

### 4. feladat: Radiális logika (src/radial.js)

**Fájlok:**
- Létrehozandó: `src/radial.js`
- Teszt: `tests/radial.test.mjs`

**Interfészek:**
- Ezt adja:
  - `HOLD_MS = 300`, `DEAD_ZONE = 30` (képpont, az egérvektor holt zónája);
  - `radialItems(st) -> Array<{ id, label, icon, action, args }>`. Az `st` mezői: `{ ride, start, hand, tool, carried, near, nearBox, canUnbox, cables }`.
    - Sorrend: a kábelek (`carried.cables[i] > 0`, `action:"equip", args:["cable",i]`), a kötődoboz (ha van), „Kéz üres” (ha van valami kézben, és nincs `start`), majd a helyzeti funkciók:
      - „Pont kezelése” (`inspectNear`, ha `near`);
      - „Kötéstálca” (`openTray`, ha `near.box` és a pont nem H);
      - „Kábel törlése” (`inspectNear`, ha a pontnak van kábele);
      - „Doboz leszerelése” (`askUnbox`, ha `canUnbox`);
      - „Kábel megszakítása” (`cancelCable`, ha `start`).
    - `ride`-ban az eredmény `[]`.
  - `sectorAt(dx, dy, n) -> index | -1`: a 0. cikk felül, óramutató szerint; a holt zónán belül `-1`.
  - `stepSel(sel, key, n) -> index`: W/A előző, S/D következő, körbe forogva; `sel == -1` esetén W/D → 0, A/S → n-1.
  - `pressE(now) / releaseE(now) -> "short" | "none"`, `holdDue(now) -> boolean`, `cancelE()`: az időzítési állapotgép egy objektumon (`G.eHold`).

- [ ] **1. lépés: a teszt megírása.** Esetek:
  - `radialItems({ride:true,…})` → `[]`;
  - `start` mellett nincs „Kéz üres”, van „Kábel megszakítása”;
  - üres kézzel nincs „Kéz üres”;
  - 0 darabos kábel nem szerepel;
  - `sectorAt(0,-100,4)` → 0, `sectorAt(100,0,4)` → 1, `sectorAt(5,5,4)` → -1;
  - `stepSel(3,"s",4)` → 0, `stepSel(-1,"a",4)` → 3;
  - `pressE(0); releaseE(200)` → "short"; `pressE(0); holdDue(310)` → true, és utána `releaseE(400)` → "none";
  - `pressE(0); cancelE(); releaseE(100)` → "none".
- [ ] **2. lépés:** a teszt FAIL.
- [ ] **3. lépés:** megvalósítás, tiszta függvényekkel.
- [ ] **4. lépés:** a teszt PASS.

### 5. feladat: Radiális réteg, billentyű- és egérkezelés

**Fájlok:**
- Módosítandó: `src/radial.js` (`openRadial`, `closeRadial`, `drawRadial`, `setupRadial`), `src/keyboard.js` (E: lenyomásra `pressE`, felengedéskor `releaseE` → `useKey()`), `src/loop.js` (`holdDue` → `openRadial()`; nyitott gyűrűnél nincs mozgás és nincs nyíl-fordulás), `src/pointer.js` (nyitott gyűrűnél a mozgás a gyűrűvektorba megy, a kattintás választ), `index.html` / `style.css` (`#radial` SVG réteg), `src/help.js`, `src/loop.js` lábléc („E nyomva · Gyorsmenü”), `src/menu.js` kézikönyv, `src/main.js` (`setupRadial`, `__game`), `tests/browser.mjs`.

**Interfészek:**
- Ezt használja: a 4. feladat függvényeit; az `actions` térképet (a cikk `action`/`args` értékét az `actions[action](...args)` hívja).
- Ezt adja:
  - `actions.openTray()`: a T billentyű törzse (`G.sel = G.near.id; G.chosen = ""; tray()`), amelyet a keyboard.js is ezen keresztül hív;
  - `G.radial = { items, sel, vx, vy } | null`;
  - `openRadial()`: csak `G.view == "play"`, `ui.hidden` és nem `ride` esetén;
  - `chooseRadial()`;
  - `closeRadial()`.

- [ ] **1. lépés: böngészőteszt írása** (előbb a FAIL). Esetek:
  - E lenyomva 400 ms → `G.radial` nem null, a `#radial` látszik, a szerelő W lenyomására nem mozdul;
  - D → `sel` nő, E → a kijelölt cikk lefut (például `equip` kábel → `G.hand` változik), a gyűrű bezárul;
  - rövid E (100 ms) a mostani `useKey` hatását adja, és nincs gyűrű;
  - Esc bezárja a gyűrűt;
  - FPS-ben szimulált rögzítés mellett a `movementX = 80` egérmozgás a jobb oldali cikket jelöli ki, és a `G.angle` nem változik.
- [ ] **2. lépés: megvalósítás.**
  - A keyboard.js E-ága: lenyomáskor `pressE(performance.now())` (a `e.repeat` figyelmen kívül), felengedéskor `releaseE`: "short" esetén `useKey()`. Nyitott gyűrűnél az új E-lenyomás `chooseRadial()`.
  - A `hide()`, a panelnyitás és a `window.onblur` hívja a `cancelE()`-t.
  - Izometrikus nézetben az egér a gyűrű közepéhez (képernyőközép) mért kurzorirányt adja. FPS-ben a `movementX/Y` összegződik a `vx`, `vy` értékbe, legfeljebb 120 px sugárral.
  - Rajzolás SVG-ben: cikkenként egy körgyűrű-szelet, ikon és felirat; a kijelölt cikk sárga (#ffd84a). A felirat `textContent`-tel kerül be.
- [ ] **3. lépés:** a tesztek, a build és a böngészőteszt zöld. Kézi próba a localhost:5173-on: FPS (rögzítve és rögzítés nélkül), izometrikus, autóban (nincs gyűrű), kábellehelyezés közben.
- [ ] **4. lépés: dokumentáció és commit.**
  - H súgó: „E nyomva tartva: gyorsmenü”.
  - Lábléc, kézikönyv.
  - JATEK.md, ARCHITEKTURA.md (radial.js, `G.radial`), FEJLESZTES.md.
  - Commit.
