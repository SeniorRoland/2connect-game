# A település újratervezése – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Cél:** új, kézzel tervezett, háromszintes település (kertváros, főtér + bevásárlóközpont, lakótelep), arányos épületekkel, széles utakkal és járdákkal. Új játéknál ez jön létre; a régi mentések változatlanul töltődnek be.

**Felépítés:** az alaprajz statikus adat (`src/layout.js`). A terepmagasságot és a szintek közti átjárhatóságot a `src/terrain.js` számolja. A `townGeometry: 3` jelzésű mentés erre épül, a régebbiek a mai kódúton futnak tovább (`groundH` = 0, régi határok és méretek).

A rajzolás a `cube` primitív `G.lift` emelésével követi a terepet. A kábelek, szereplők, autó és kamera abszolút magasságot kapnak `groundH`-ból.

**Technika:** Vite 8, ES-modulok, three 0.187.0, `node --test`, playwright-core böngészőteszt.

**Terv (spec):** `docs/superpowers/specs/2026-12-18-telepules-design.md`

## Globális megszorítások

- Ág: `feature/telepules`. Develop-ba olvasztás és push csak kérésre.
- Mentés: új település `townGeometry: 3`. Az 1-es (hiányzó) és 2-es mentés pontosan úgy töltődik be és rajzolódik, mint ma: régi rács, régi házméret, sík talaj, ±5,65-ös határ.
- Lépték:
  - egy szint `LEVEL_H = 0.54`;
  - a szintek magassága 0 / 0,54 / 1,08;
  - kétsávos út `roadHalf = 0.55`, járdával `shoulderHalf = 0.91`;
  - az épületek a mai rajzhoz képest ×1,5 (`BUILD_SCALE = 1.5`);
  - a szereplők `METER` = 0,18 marad, `WALK_SPEED` = 0,4 marad.
- Rámpa lejtése legfeljebb 1:6 (0,54 emelkedés ≥ 3,24 hosszon).
- Pálya félszélessége az új településen `MAP_HALF = 15` (mozgáshatár 14,8).
- Panelház 4–10 szint, 8–20 lakás. Társasházszabály változatlan (`houseFloors = ceil(lakás/2)`).
- Kábelek: nincs új szabály, nincs hosszkorlát. Csak a rajz igazodik.
- Projektszabályok:
  - mellékhatás csak `setup…`-ban;
  - új modul a `window.__game`-be;
  - DOM API a paneleken;
  - Three.js 0.187.0;
  - nincs új függőség;
  - a dev szerver 127.0.0.1:5173.
- Teljesítmény: a képkockaidő legfeljebb ~20%-kal nőhet a mai pályához képest, legfeljebb 16 000 kocka.

## Ellenőrzési fókusz

Az alábbiakat a spec megköveteli, de a feladatonkénti tesztek nem fedik le maguktól; mindegyikhez tartozik egy teszt a felelős feladatban.

1. **Régi mentés:** egy 2-es mentés betöltésekor a régi kódút futása megszakadhat a `townGeometry == 2` ellenőrzéseken (`upgradeTown`, `main.js` `oldGeometry`), és a 3-as települést „régi”-nek kezelheti. Elvárt: a 3-ast semmi nem migrálja, a 2-es változatlan. Teszt: 1. és 2. feladat.
2. **Lépcső autóval, támfal gyalog:** a kocsi lépcsőn vagy falon át, a szerelő falon át nem juthat szintet váltani. Elvárt: megáll, mint ma egy háznál. Teszt: 4. feladat.
3. **Szintváltás a kábel közepén:** egy föld alatti kábel, amelynek a két vége azonos szinten van, de közben egy alacsonyabb szintet keresztez. Elvárt: a kábel végig a terep alatt marad, nem lóg a levegőben. Teszt: 5. feladat.
4. **Kis házszám:** 1–5 előfizetős játékban egy panelház sem bekötendő, mégis minden panelház áll díszletként és takar. Teszt: 2. és 3. feladat.
5. **Kezdőhely és ütközés:** az új játék indulásakor a szerelő és az autó úton áll, nem épületben vagy falon. Teszt: 2. feladat.

---

### 1. feladat: Terep és alaprajz adat

**Fájlok:**
- Létrehoz: `src/layout.js`, `src/terrain.js`
- Teszt: `tests/terrain.test.mjs`

**Interfészek:**
- Termel (`src/layout.js`):
  - `LEVEL_H = 0.54`, `MAP_HALF = 15`
  - `LAYOUT` objektum:
    - `terraces: [{ level: 0|1|2, rect: [x0, y0, x1, y1] }]`, téglalapok, átfedés nélkül lefedik a ±15-ös területet;
    - `ramps: [{ rect, axis: "x"|"y", from: level, to: level, stairs: bool }]`. A `stairs: true` csak gyalogos; a rámpa a tengelye mentén lineárisan vált `from`-ról `to`-ra;
    - `roads: [[x, y][]]`;
    - `lots: [{ x, y, a, kind: "house"|"flat"|"panel" }]`. Legalább 20 `house` (kertváros), 6 `flat` (főtér körül), 5 `panel` (lakótelep);
    - `poles: [x, y][]`, `pits: [x, y][]`, `hub: [x, y]`, `spawn: { me: {x, y}, van: {x, y, a} }`;
    - `props: [{ type: "church"|"fountain"|"mall"|"parking"|"playground"|"bench"|"car", x, y, a }]`.
- Termel (`src/terrain.js`):
  - `groundH(x, y) -> number`: a régi geometriánál mindig 0.
  - `levelAt(x, y) -> 0|1|2|null`: `null`, ha rámpán vagy lépcsőn áll.
  - `canMove(from, to, vehicle) -> boolean`: `false`, ha a magasságkülönbség > 0,1, vagy ha `vehicle` és a `to` lépcsőn áll.
  - `wallSegments() -> [[x0, y0, x1, y1]]`: a szinthatárok azon szakaszai, ahol nincs rámpa vagy lépcső.
  - `isNewTown() -> boolean` (`G.g?.townGeometry == 3`).

**Elrendezés:**
- Felső terasz (2): y < −5, kertváros.
- Középső (1): −5 ≤ y < 4; a főtér x < 2, a bevásárlóközpont parkolóval x ≥ 2.
- Alsó (0): y ≥ 4, lakótelep.
- A fő észak–déli út két rámpán megy át (a rámpa 3,4 hosszú). Mindkét határon legalább egy lépcső is van.
- A központ az alsó szinten van, a legközelebbi lakott telektől legalább 5,5 egységre, közte oszlopsorral.

A pontos koordinátákat a megvalósító választja meg úgy, hogy az alábbi tesztek átmenjenek.

- [ ] **1. lépés: hibás tesztek** a `tests/terrain.test.mjs`-ben (a `G.g = { townGeometry: 3 }` beállítással):
  - `régi geometria sík`: `G.g = { townGeometry: 2 }`, `groundH(3, -7) === 0`, és `canMove({x:0,y:0},{x:0.1,y:0},false) === true`.
  - `szintek magassága`: minden terasz közepén `groundH === level * 0.54`.
  - `rámpa lejtése`: minden rámpán, a tengelye mentén 0,05-ös lépésekkel mintavételezve, a szomszédos minták különbsége ≤ 0,05/6 + 1e-9.
  - `a fal megállít, a rámpa átenged`:
    - a `wallSegments()` első szakaszának közepén, a fal két oldalán 0,05-re vett pontok között `canMove(..., false) === false`;
    - egy rámpán végiglépkedve (0,05-ös lépés) minden lépésre `canMove(..., true) === true`.
  - `lépcsőn csak gyalog`: egy `stairs` rámpa közepén `canMove(a, b, true) === false` és `canMove(a, b, false) === true` (a és b 0,05-re a tengely mentén).
  - `telkek egy szinten`: minden telek közepe ±0,9-es négyzetének 4 sarkában `levelAt` azonos és nem `null`.
  - `oszlop, akna, fa nem a falon`: minden pole és pit 0,3-as körében `levelAt` állandó.
  - `utak folytonosak`: minden út 0,1-enként mintavételezve; a szomszédos `groundH` különbség ≤ 0,1/6 + 1e-9 (csak rámpán vált).
  - `központ távol`: a hub és a legközelebbi lot távolsága ≥ 5,5.
  - `kezdőhely úton`: a spawn.me és a spawn.van egy úttól ≤ 0,55-re, nem lépcsőn.
- [ ] **2. lépés:** `npm test`. Várt: FAIL, `Cannot find module '../src/terrain.js'`.
- [ ] **3. lépés:** `src/layout.js` és `src/terrain.js` megírása. A rámpán `groundH` lineáris interpolációt használ a `from`/`to` szint között a tengely mentén. A lépcső ugyanígy (a gyalogos simán halad, a rajz fokokat mutat).
- [ ] **4. lépés:** `npm test`. Várt: minden teszt PASS.
- [ ] **5. lépés: commit** – `git add src/layout.js src/terrain.js tests/terrain.test.mjs && git commit -m "Település: terep és alaprajz"`

### 2. feladat: Új település létrehozása, mentés, készlet

**Fájlok:**
- Módosít: `src/town.js`, `src/main.js` (betöltés, `__game`), `src/runtime.js` (`init` kezdőhely)
- Teszt: `tests/town.test.mjs` (új); a régi koordinátákra épülő tesztek (`tests/actions.test.mjs`, `tests/camera.test.mjs`, `tests/browser.mjs` `fresh(8)` hívásai) átállnak `freshClassic(8)`-ra

**Interfészek:**
- Felhasznál: `LAYOUT`, `isNewTown`, `groundH`.
- Termel (`src/town.js`):
  - `freshClassic(count)`: a mai `fresh` változatlan törzse, `townGeometry: 2`.
  - `fresh(count)`: az új település, `townGeometry: 3`.
  - `mix(count) -> { houses, flats, panels }`:
    - `panels = floor(count/6)`
    - `flats = count < 2 ? 0 : max(1, floor(count/4))`
    - `houses = count - panels - flats`
  - `stockFor(nodes) -> { stock: [a, b, c, d], boxes, split: [x, y, z] }`, ahol a legkisebb érték a mai 30/22/18/14, 24 és [14, 10, 6].
  - `export let roadHalf`, `export let shoulderHalf`, `export let mapHalf`, valamint `applyGeometry()`. Ez beállítja őket: a 3-as geometriánál 0,55 / 0,91 / 14,8, különben 0,5 / 0,71 / 5,65. Mindig a `G.g` cseréje után hívandó (`fresh`, `freshClassic`, betöltés).
  - `upgradeTown()`: csak `townGeometry < 2` esetén dolgozik.
  - `roads()`: a 3-as geometriánál `LAYOUT.roads`.
- H csomópont új mezői: `lot` (a `LAYOUT.lots` indexe), `kind`, `apartments`.
  - A panel `apartments` értéke `2 × (4..10)`.
  - A flat értéke 4, 6 vagy 8, mint ma.
  - A `houseSize` csak `house`-nál van.
  - A nem kiválasztott telkek nem csomópontok.
  - A K a `LAYOUT.hub`-on áll; az O és A csomópontok a `LAYOUT.poles/pits`-en.

- [ ] **1. lépés: hibás tesztek** a `tests/town.test.mjs`-ben:
  - `mix`:
    - `mix(1)` → `{houses:1, flats:0, panels:0}`;
    - `mix(5).panels === 0`;
    - `mix(6)` → `{houses:4, flats:1, panels:1}`;
    - `mix(20)` → `{houses:12, flats:5, panels:3}`.
  - `fresh(20)`:
    - `G.g.townGeometry === 3`, 20 H csomópont, mind különböző `lot`-on, és minden H `kind`-ja megegyezik a `LAYOUT.lots[lot].kind`-dal;
    - a panelek `apartments` értéke 8 és 20 között páros;
    - a K a hubon áll.
  - `fresh(3)`: nincs panel H.
  - `készlet elég`:
    - `fresh(20)` után `stock[3] ≥` (flat + panel H-k száma) + 4;
    - a `stock[0]` legalább a house-ok száma + 10;
    - minden érték ≥ a mai alsó határ.
  - `geometria-metrikák`:
    - `fresh(8)` után `roadHalf === 0.55 && mapHalf === 14.8`;
    - `freshClassic(8)` után `roadHalf === 0.5 && mapHalf === 5.65`.
  - `kezdőhely`: `fresh(8)` után `G.me` és `G.van` egyezik a `LAYOUT.spawn`-nal, és egyik sincs H/K csomóponttól 0,62-n belül.
  - `régi mentés változatlan`:
    - a `tests/network.test.mjs` meglévő régi mintájából (`delete g.townGeometry`), valamint egy `townGeometry: 2` mintából;
    - `upgradeTown()` + `applyGeometry()` után a 2-es minta csomópontjai és élei mélyen egyenlők az eredetivel, és `groundH(1, 1) === 0`.
  - `3-as nem migrál`: `fresh(8)` után a csomópontok másolata, majd `upgradeTown()` után mélyen egyenlő.
- [ ] **2. lépés:** `npm test`. Várt: FAIL (`mix`/`freshClassic` nincs exportálva).
- [ ] **3. lépés:** implementáció.
  - A `fresh` a mai mezőket (stock, carried, tray stb.) ugyanúgy állítja, a `stockFor` értékeivel.
  - A `main.js` `oldGeometry` feltétele: `(G.g.townGeometry || 1) < 2`. Betöltés után `applyGeometry()`.
  - A `catch` ágban a `fresh(8)` az új település.
  - Az `init` a 3-as geometriánál a `LAYOUT.spawn`-ra teszi a szerelőt és az autót.
  - A `__game`-be bekerül: `layoutModule`, `terrainModule`.
  - A `plantTrees`/`treeAllowed` a 3-as geometriánál a `LAYOUT.lots` összes telkét (nem csak a H csomópontokat) kerüli, és fasorokat ültet az utak mentén a járdán kívül, a `mapHalf - 0.3` határon belül. Teszt a fenti listához: `fresh(8)` után egyetlen fa sincs telek ±0,9-es négyzetében, úton (`roadDistance < shoulderHalf`) vagy támfal 0,3-es sávjában.
  - Minden `5.65` előfordulás (`loop.js`, `main.js`) `mapHalf`-ra cserélődik, a `town.js` `5.35` értéke `mapHalf - 0.3`-ra.
  - A régi koordinátás tesztek `freshClassic`-ra váltanak.
- [ ] **4. lépés:** `npm test`. Várt: minden PASS.
- [ ] **5. lépés: commit** – `git commit -m "Település: új település létrehozása, mentés, készlet"` a módosított fájlokkal.

### 3. feladat: Rajzolás – terep, utak, épületek, díszletek, kiválogatás

**Fájlok:**
- Módosít: `src/renderer.js` (`cube` + `G.lift`, a `scene` talaj/út/csomópont része), `src/scenery.js` (`cottage` ×1,5, panelház, díszletek, `grassPoints`, fák)
- Létrehoz: `src/props.js` (díszletek rajza: templom, szökőkút, bevásárlóközpont, parkoló, játszótér, pad, parkoló autó, díszletház, támfal, lépcső)
- Teszt: `tests/browser.mjs` (új esetek)

**Interfészek:**
- Felhasznál: `groundH`, `wallSegments`, `LAYOUT`, `isNewTown`, `roadHalf`/`shoulderHalf`.
- Termel:
  - `G.lift` (szám, alapértéke 0): a `cube` a `h`-hoz hozzáadja. A rajzoló `G.lift = groundH(x, y)`-t állít egy objektum előtt, és utána 0-ra.
  - `drawProps(near)` a `src/props.js`-ből.
  - `near(x, y, r = 0) -> boolean` a `src/renderer.js`-ben: igaz, ha a pont a kamera fókuszától (`G.camAt ?? G.me`) legfeljebb `cullRadius() + r`-re van. A `cullRadius()` izometrikusan `G.scale * 1.6 + 2`, FPS-ben 9; a régi geometriánál `Infinity`.
- Rajzolási szabályok:
  - Terasz: lapos zöld lap a szint magasságán.
  - Támfal: kockás kőfal (0x9a948a) a `wallSegments` mentén, a két szint közti magassággal.
  - Rámpa: lejtős útlap (ferde kocka, `cube` forgatás nélkül, rövid szeletekben).
  - Lépcső: 6 fok.
  - Út: a mai két réteg, `G.lift`-tel; a járdaszegély világosabb sáv.
  - Díszletház: a telek `kind`-ja szerinti épület, szürkébb tetővel és felirat nélkül; takar (`blocks`), de nem választható.
  - Panelház: `floors × 0.54` magas, erkélysorral és lépcsőházzal.
  - Minden épület, fa, fű és díszlet csak `near`-en belül rajzolódik.
  - A régi geometriánál a rajz bitre ugyanaz, mint ma.

- [ ] **1. lépés: hibás böngészőtesztek** a `tests/browser.mjs`-ben (`fresh(8)` után; a `testHooks.cube` gyűjti a hívásokat):
  - `új település terasza`: a kertváros egy telkének közelében gyűjtött kockák között van olyan, amelynek alja `≥ 1.08 - 1e-6`, és egy épületé.
  - `panelház magassága`: `fresh(20)` után egy panel H közelében a legmagasabb kocka teteje ≥ `G.lift + floors * 0.54`.
  - `díszletház takar`: egy nem kiválasztott telek közepére állított szerelőnél a `blocks`-szal áttetszővé tett kocka létezik (`G.ghostCount > 0`), ha a telek a szerelő és a kamera közé esik.
  - `kiválogatás`: egy képkockában a kockák száma < 16 000, és a kamerától 25 egységre levő telek kockái nincsenek a gyűjtöttek között.
  - `régi rajz változatlan`: a `freshClassic(8)` után, rögzített `G.me`, nézet és véletlenmag mellett a gyűjtött kockák száma és első 50 eleme megegyezik egy, a változtatás előtt a teszt első futásakor rögzített mintával. A mintát a teszt fájlba írja, ha nincs: `tests/fixtures/classic-cubes.json`.
- [ ] **2. lépés:** `npm run build && npm run test:browser`. Várt: az új esetek FAIL, a régi rajz eset PASS (a minta most rögzül).
- [ ] **3. lépés:** implementáció a fenti szabályok szerint.
- [ ] **4. lépés:** `npm test && npm run build && npm run test:browser`. Várt: minden PASS.
- [ ] **5. lépés: commit** – `git commit -m "Település: terep, utak, épületek és díszletek rajza"`

### 4. feladat: Szereplők, autó, kamera és ütközés a terepen

**Fájlok:**
- Módosít:
  - `src/loop.js` (mozgás: `canMove`, határ);
  - `src/characters.js` (`placeFigure(holder, x, y, heading, z = 0)`);
  - `src/vehicle.js` (`updateVehicle`: magasság és bólintás);
  - `src/renderer.js` (kamera szemmagassága, `blocks` magasság);
  - `src/population.js` (járókelők és állatok magassága, `clearPath` + `canMove`);
  - `src/camera.js`, ha a fókusz magasságot kap.
- Teszt: `tests/characters.test.mjs`, `tests/browser.mjs`

**Interfészek:**
- Felhasznál: `groundH`, `canMove`, `mapHalf`.
- Termel:
  - `placeFigure(holder, x, y, heading, z = 0)`: `holder.position.set(x, -y, z)`.
  - A kocsi: `vehicle.position.z = groundH(van)`. `vehicle.rotation.y` a lejtőből: az elöl/hátul ±0,3-re mért `groundH` különbségéből, `atan2(dh, 0.6)`, a meglévő `rotation.z`-vel együtt. A `rotation.order` `"ZYX"`.
  - Kamera: a `scene()` `eye`-ja és a `cam.position.z` / `lookAt` z-je `+ groundH(driverX, driverY)`.
  - A `blocks(x, y, radius, h)` a `h`-t a pont és a szerelő `groundH` különbségével korrigálja: `h + groundH(x, y) - groundH(G.me)`.
- Mozgás: `G.me = p` csak ha a mai feltételek és `canMove(G.me, p, G.ride)` is teljesülnek. Elakadt kocsinál `G.vehicleSpeed = 0`, mint ma.

- [ ] **1. lépés: hibás tesztek:**
  - `characters.test.mjs`: `placeFigure` a `z = 0.54` argumentummal a `position.z`-t 0,54-re állítja.
  - `browser.mjs`, `fresh(8)` után:
    - `szerelő rámpán fel`: a szerelőt a rámpa alsó végére tesszük, és ráfordítjuk. W-t tartunk 12 s-ig, majd a `groundH(G.me)` ≥ 0,5. A figura talpa (a `figures` tesztben használt mérés) a `groundH`-tól ±0,03-on belül.
    - `fal megállít`: a szerelő a fal tövében, a fal felé fordítva, W 2 s. Utána a `levelAt` nem változott, és a távolság a faltól < 0,3.
    - `autó lépcsőn nem`: a kocsit a lépcső aljára tesszük, ráfordítjuk, gázt adunk 3 s-ig. A kocsi `levelAt` értéke nem változik.
    - `autó rámpán`: a kocsi a rámpán; a `vehicle.position.z` egyezik a `groundH(G.van)`-nal ±0,01-en belül, és a `rotation.y ≠ 0`.
    - `járókelő a terepen`: minden ember figurájának `position.z` értéke ±0,02-en belül egyezik a `groundH`-val.
    - `régi pálya sík`: `freshClassic(8)` után az autó `position.z === 0`, és a ±5,65 határ megmarad. A szerelőt a (5,6; 0) pontba tesszük, és kelet felé W 1 s: x < 5,65.
- [ ] **2. lépés:** `npm test && npm run build && npm run test:browser`. Várt: az új esetek FAIL.
- [ ] **3. lépés:** implementáció.
- [ ] **4. lépés:** ugyanaz a parancs. Várt: minden PASS, a meglévő gyaloglás/FPS/takarás esetek is.
- [ ] **5. lépés: commit** – `git commit -m "Település: szereplők, autó és kamera a terepen"`

### 5. feladat: Kábelek, oszlopok, aknák, feliratok a terepen

**Fájlok:**
- Módosít: `src/renderer.js` (`drawCable`, `drawPit`, oszlop/doboz/K, `tag`)
- Teszt: `tests/browser.mjs` (a meglévő `testHooks.drawCable` mellett a `cableSegment` végpontjainak gyűjtése: `testHooks.cableSegment`)

**Interfészek:**
- Felhasznál: `groundH`.
- Szabályok (minden magasság abszolút):
  - **A–A (föld alatt):** 0,1-enként mintavételezve a pont magassága `groundH(p) - 0.06`. Ahol két szomszédos minta szintje eltér (támfal), ott függőleges szakasz van (a védőcső). A védőcső szürke, 0x7d8790 színű, a fal síkjában, 0,02-es sugarú kocka, a magasabb szint felszínétől az alacsonyabb `groundH - 0.06`-ig.
  - **O–A:** mint ma, de az oszlop teteje `groundH(pole) + 0.96`, az alja `groundH(pole) - 0.06`. A föld alatti rész az A–A szabály szerint fut az aknáig.
  - **Légkábel és többi:** a végpontok magassága `groundH(végpont) + height(n)`. A belógás `0.44 f(1-f)` marad. Alsó korlát: `groundH(pont) + 0.03` minden mintánál (nem fut a terasz földjébe).
  - Az oszlopok, aknák, dobozok, a K és a feliratok `G.lift = groundH(x, y)`-nal rajzolódnak; a `tag` magasságához is hozzáadódik.

- [ ] **1. lépés: hibás böngészőtesztek** (`fresh(8)` után, a `testHooks.cableSegment` gyűjti a `(from, to)` párokat):
  - `föld alatti kábel a terep alatt`: két, azonos szinten (1) levő, de az alsó szinten át összekötött A csomópont között (ilyen párt a teszt a `LAYOUT.pits`-ből keres, vagy két ideiglenes A csomópontot vesz fel) minden szegmensvégpontra `h ≤ groundH(x, y) - 0.05`.
  - `támfalon védőcső`: egy különböző szintű A–A pár kábelében van olyan szegmens, amelynek `|Δh| ≥ 0.5` és vízszintes hossza ≤ 0,05.
  - `légkábel nem megy a földbe`: két különböző szintű oszlop közti kábel minden mintájára `h ≥ groundH(x, y) + 0.03 - 1e-6`.
  - `oszlop a terepen`: a felső szinten álló O-ra a kockák között van olyan, amelynek alja `1.08 ± 1e-6`, és magassága 1.
  - `régi kábelrajz változatlan`: `freshClassic(8)` után egy A–A és egy O–A kábel szegmensei a mai értékekkel (h = −0,06 / 0,96) egyeznek.
- [ ] **2. lépés:** build + `npm run test:browser`. Várt: az új esetek FAIL.
- [ ] **3. lépés:** implementáció.
- [ ] **4. lépés:** `npm test && npm run build && npm run test:browser`. Várt: PASS.
- [ ] **5. lépés: commit** – `git commit -m "Település: kábelek és hálózati elemek a terepen"`

### 6. feladat: Térkép, járókelők útvonala, panelházak a hálózatban

**Fájlok:**
- Módosít: `src/map.js`, `src/population.js`
- Teszt: `tests/network.test.mjs`, `tests/browser.mjs`

**Interfészek:**
- Felhasznál: `LAYOUT`, `wallSegments`, `mapHalf`, `roads()`, `sidewalkPoint`.
- Térkép:
  - méretarány `s = min(G.W / (2*mapHalf + 1), (G.H - 160) / (2*mapHalf))`;
  - a teraszok kitöltése szintenként: 0 → `#cee2c8`, 1 → `#bcd6b3`, 2 → `#a9c99e`;
  - támfal: `#6f6a62` vonal, 3 px;
  - rámpa: nyíl a lejtő irányában; lépcső: rövid keresztvonalak;
  - díszletházak halvány szürke téglalapként, felirat nélkül.
  - A régi geometriánál a mai rajz változatlan.
- Járókelők: a 6 járókelő a `roads()` első 6 útjának járdáján indul, mint ma. Az útjuk végén megfordulnak, és a mozgásukat a `canMove(..., false)` is szűri (rámpán átmennek, lépcsőre nem lépnek, mert a lépcső nem járda).
- Panelház a hálózatban: nincs kódváltozás a `network.js`-ben. A tesztek rögzítik, hogy a 20 lakásos ház a mai szabállyal működik.

- [ ] **1. lépés: hibás tesztek:**
  - `network.test.mjs`:
    - `20 lakásos panelház 20 szállal aktív`: H `apartments: 20`, 4×6-os (24 szál) bekötés és 20 különböző élő szál esetén aktív.
    - `19 szállal nem aktív` (elutasított eset).
    - `4 szálas bekötéssel nem aktív`: 1×4-es (4 szálas) bekötőkábellel a 20 lakásos ház nem lesz aktív; a vizsgálat 4/20 szálat mutat (a meglévő társasház-tesztek mintájára).
  - `browser.mjs`:
    - `térkép a teljes pályát mutatja`: M nézetben a `fresh(20)` után minden H csomópont `X(n.x)`, `Y(n.y)` értéke a vásznon belül van; a régi geometriánál a mai `s` képlet adja ugyanazt.
    - `járókelő nem megy lépcsőre`: 60 s szimuláció után egyetlen ember sem áll `stairs` rámpán.
- [ ] **2. lépés:** `npm test && npm run build && npm run test:browser`. Várt: a térkép- és járókelő-esetek FAIL. A hálózati esetek valószínűleg PASS-olnak (ez a cél: a szabály változatlan). Ha átmennek, a lépés eredménye ezt rögzíti.
- [ ] **3. lépés:** implementáció.
- [ ] **4. lépés:** ugyanaz a parancs. Várt: PASS.
- [ ] **5. lépés: commit** – `git commit -m "Település: térkép, járókelők, panelházak a hálózatban"`

### 7. feladat: Teljesítmény, dokumentáció, kézi próba

**Fájlok:**
- Módosít: `docs/JATEK.md` (település rész: városrészek, szintek, panelház, díszletek), `docs/ARCHITEKTURA.md` (layout.js, terrain.js, props.js, `G.lift`, `townGeometry: 3`), `README.md`, ha a funkciólista érinti, `docs/FEJLESZTES.md` (tesztmátrix), a H menü és a HUD csak akkor, ha az irányítás változott (nem változik: lépcsőn és rámpán W).
- Ideiglenes: `tests/_perf.mjs` (törlendő commit előtt)

- [ ] **1. lépés: teljesítménymérés.** Ideiglenes playwright-core szkript a `serve("dist")`-tel.
  - `freshClassic(8)` és `fresh(20)` mellett 300 képkocka iso nézetben, a szerelő a pálya közepén.
  - Mért adatok: átlagos képkockaidő és a legnagyobb kockaszám.
  - Várt: az új ≤ 1,2 × régi, a kockaszám < 16 000. Ha nem teljesül, csökkentsd a `cullRadius`-t, vagy a fű sűrűségét a távolban, és ismételd.
- [ ] **2. lépés: dokumentáció** a fenti fájlokban, magyarul.
- [ ] **3. lépés: kézi próba a beépített böngészőpanelen.**
  - Mentés megőrzése: `sessionStorage.bk2c = localStorage.field3` → új játék (20 ház) → próba → visszaállítás és egyezés ellenőrzése.
  - Mit nézz meg:
    - séta a rámpán és a lépcsőn;
    - a fal megállít;
    - az autó a rámpán;
    - FPS a felső szinten;
    - takarás a panelháznál;
    - egy panelház bekötése;
    - M térkép;
    - forgatás és nagyítás.
  - Egy régi mentést is tölts be: a régi település jelenjen meg.
- [ ] **4. lépés:** `npm test && npm run build && npm run test:browser`. Várt: minden PASS.
- [ ] **5. lépés: commit** – `git commit -m "Település: dokumentáció"` (a `tests/_perf.mjs` törölve).
