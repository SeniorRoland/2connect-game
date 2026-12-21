# Karácsonyi téma – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Cél:** decemberben, illetve bekapcsolt témánál havas, karácsonyi település: hó, havas tetők, eltűnő lábnyomok, varjak, hóesés, a főtéren karácsonyfa és árusok.

**Felépítés:** egy mellékhatás nélküli téma modul (src/winter.js) mondja meg, hogy tél van-e, és adja a színleképezést. Mellette két kis modul van: src/prints.js a lábnyomokhoz, src/snowfall.js a hóeséshez. Mindhárom a meglévő `cube`/`modelAt` rajzolókon keresztül jelenik meg. A főtéri díszlet adatai a layout.js-ben vannak, a rajza a props.js-ben, a szilárdsága a town.js `solidBoxes()`-ában.

**Technika:** Vite 8, Three.js 0.187.0 kockás rajzolás, `node --test`, Playwright böngészőteszt.

**Terv:** docs/superpowers/specs/2026-12-21-karacsony-design.md

## Globális korlátok

- A felület és a kommentek magyarok, a függvénynevek rövidek és angolok.
- A közös állapot a `G`-n van; mellékhatás csak a `setup…` függvényekben lehet.
- A field3 mentés nem változik. A téma kulcsa `2connect.tema`, értéke `auto|on|off`, alapértéke `auto`.
- December = `getMonth() == 11` a `clockNow()` szerint.
- `off` mellett a rajz kockára pontosan a mostani.
- Gépi szövegcsere előtt LF sorvég, utána `npm run format`.

## Review Focus

1. A teszt decemberben fut, a téma pedig `auto`. A színt vagy kockaszámot vizsgáló régi tesztek ezért eltörhetnek. Ahol kell, ezekben `G.theme = "off"` rögzíti a témát (Task 1, 7. lépés).
2. Menet közben a téma átkapcsolása. A szilárd tárgyak, a varjak és az árusok rögtön kövessék (cache kulcs: `winterOn()`), és ne maradjon beragadt varjú vagy szilárd doboz (Task 3, Task 5).
3. A szerelő bent áll a bódé helyén, amikor tél lesz. A `solidDistance` negatív értéke engedi kifelé mozogni, ezt egy meglévő mechanizmus kezeli. A teszt csak azt ellenőrzi, hogy a hely nem a kezdőpont és nem hálózati pont mellett van.
4. Járműből vagy teleportáláskor (3-nál nagyobb ugrás) nem keletkezik lábnyomcsík (Task 4).
5. A tárhely nem érhető el (beágyazott oldal): a téma `auto` marad, nincs kivétel (Task 1).

---

### Task 1: Téma modul és menükapcsoló

**Fájlok:** új src/winter.js, tests/winter.test.mjs; módosul src/menu.js, src/actions.js, src/main.js (setupWinter, `window.__game`).

**Interfészek – amit ad:**
- `isChristmas(date: Date, mode: "auto"|"on"|"off"): boolean`
- `winterOn(): boolean` – `isChristmas(clockNow(), G.theme)`
- `readTheme(store?): mode`, `writeTheme(mode, store?)` – kivételtűrő, ismeretlen érték esetén `"auto"`
- `snowTint(col: number): number` – télen `0x91c972 → SNOW (0xeef2f6)`, `0x86bd66 → SNOW_FAR (0xdde4ec)`, minden más szín változatlan; nem télen mindig változatlan
- `roofTint(col: number): number` – télen a havas tető színe: `0xf4f6f9`, ha a szín páros alap, `0xe4e9ef`, ha a sávváltozat (a hívó `j % 2` alapján adja meg: `roofTint(tile, j % 2)`); nem télen `col`
- `G.theme`, `setupWinter()` (beolvassa a tárat)
- művelet: `setTheme` (a select `data-change`), a menü újranyitásával

- [ ] Teszt: `isChristmas(new Date(2026,10,30),"auto")===false`, dec. 1. és dec. 31. 23:59 → true, jan. 1. → false; `"on"` júliusban true; `"off"` decemberben false.
- [ ] Teszt: `readTheme` egy `{getItem:()=>"on"}` tárból → `"on"`; `"xyz"` → `"auto"`; dobó tár → `"auto"`; a `writeTheme` után a tár értéke `"off"`.
- [ ] Teszt: `G.theme="on"` mellett `snowTint(0x91c972)===0xeef2f6`, `snowTint(0x687889)===0x687889`, `roofTint(0xc45538,0)===0xf4f6f9`; `G.theme="off"` mellett mindkettő a bemenetet adja vissza.
- [ ] Futtasd: `node --test tests/winter.test.mjs`, ekkor FAIL.
- [ ] A winter.js megírása. A menüben a hangerő alá kerül a „Téma” `<select data-change=setTheme>` választó (Automatikus – decemberben karácsony / Mindig karácsony / Soha), és bekerül az actions térképbe.
- [ ] `npm test`, ekkor PASS a winter-tesztekre.
- [ ] Mindenhol, ahol egy későbbi taskban színt vagy kockaszámot ellenőrző régi teszt eltörik, `G.theme = "off"` kerül a teszt elejére.
- [ ] Commit.

### Task 2: Havas talaj és tetők

**Fájlok:** src/props.js (`drawTerrain`: `snowTint(c[6])`; a tetők színe: 607–624, 645–673 és 809–826 körül `roofTint`), src/scenery.js (cottage tető, `grass` télen nem rajzol), src/renderer.js (a sík talaj `snowTint(0x91c972)`; a H-ház teteje `roofTint`, a KP narancs maradjon). Teszt: tests/winter.test.mjs.

- [ ] Teszt `testHooks.cube` rögzítéssel (a props.test.mjs mintájára): egy új település `drawTerrain`-je `"on"` mellett nem tartalmaz `0x91c972` kockát, `0xeef2f6` kockát viszont igen; `"off"` mellett fordítva. A `grass(0,0,0)` `"on"` mellett 0 kockát rajzol, `"off"` mellett 3-at.
- [ ] FAIL, implementálás, PASS, commit.

### Task 3: Főtéri karácsonyfa, bódék, árusok

**Fájlok:** src/layout.js (`WINTER_PROPS`: `{type:"xmastree",x,y,a}`, két `{type:"stall",x,y,a,goods:"wine"|"kurtos"}`; `PROP_FOOTPRINT.xmastree=[0.3,0.3]`, `stall=[0.34,0.2]`), src/props.js (modellek; `drawProps` télen a `WINTER_PROPS`-ot is rajzolja; a felirat `tag`-gel 3 egységen belül), src/town.js (`solidBoxes()` télen `+WINTER_PROPS` dobozai; a cache kulcsa a `winterOn()` értéke; a telkek indexe nem változik), src/population.js (két árus a pult mögött `vendor:true, speed:0`; `hidden = !winterOn()` a lépésben). Teszt: tests/winter.test.mjs.

A helyek a főtér téglalapján belül vannak (`plaza` x −5,2, y 0,95, ±3,6 × ±1,25). A jelenlegi elrendezésben a fa a szökőkút és a templom között áll (≈ −4,4; 1,45), a bódék a tér északi szélén és a nyugati felén. A pontos értékeket a tesztek rögzítik.

- [ ] Teszt: minden `WINTER_PROPS` doboz teljesen a `plaza` dobozán belül van; nem metsz `solidBoxes()`-elemet (`"off"` mellett számolva) és egymást sem; a középpontja legalább 0,6-ra van minden `LAYOUT.poles`/`pits` ponttól; legalább 0,4-re a tér déli szélétől (a járda felé).
- [ ] Teszt: `"on"` mellett `solidDistance(fa.x, fa.y) < 0`, `"off"` mellett `> 0`; a `solidBoxes()[i]` telekindexek mindkét esetben azonosak.
- [ ] Teszt: `"on"` mellett a `drawProps` kockái között vannak a fenyő színei (`0x2f6b3a`) és a bódé előtetője (`0xd23a3a`); `"off"` mellett nincsenek.
- [ ] Teszt: az új település népesítése után két `vendor` van; `"off"` mellett mindkettő `hidden`.
- [ ] FAIL, implementálás (este az égők `glow`-val világítanak), PASS, commit.

### Task 4: Lábnyomok

**Fájlok:** új src/prints.js, a lépés a loop.js-ből (`stepPrints(dt)` az `stepAmbient` mellett), a rajz a renderer.js-ből (`drawPrints(near)` a `drawAmbient` előtt). Teszt: tests/prints.test.mjs.

**Interfészek:**
- `PRINT_LIFE = 60` (s), `PRINT_STEP = 0.09` (egység, ≈ 0,5 m), `MAX_PRINTS = 400`
- `onSnow(x, y): boolean` – tél van, és a hely nem út/padka (`roadDistance >= shoulderHalf`), nem `plaza`/`parking`/`playground`/téli díszlet
- `G.prints: {x,y,a,t}[]` (körpuffer), `stepPrints(dt)`: a szerelő gyalog (`!G.ride`) és a látható, nem ülő `G.people`; 3-nál nagyobb ugrásnál nincs nyom; `t` az eltelt idő
- `printColor(age): number` – `0xb9c6d6` → a hó `0xeef2f6`, lineárisan

- [ ] Teszt: `"on"` mellett a szerelő 1 egységet sétál havon, és ≈ 11 nyom keletkezik, felváltva bal és jobb oldalon; úton 0; `G.ride` mellett 0; egy 5 egységes ugrás nem hagy nyomot.
- [ ] Teszt: `PRINT_LIFE + 0.1` s léptetés után `G.prints.length === 0`; `"off"` mellett nincs nyom; 1000 lépés után a lista ≤ `MAX_PRINTS`.
- [ ] FAIL, implementálás, PASS, commit.

### Task 5: Varjak

**Fájlok:** src/ambient.js (`resetAmbient` télen `CROWS = 14` varjat ad `kind:"crow"`-val; az újraépítés kulcsa `ambientMap` és `winterOn()`; a varjú `return` helyett új havas helyre száll; a rajz fekete varjú `0x1c1c22`, 1,8 helyett 2,6-os nagyítással, ugrálva). A havas helyek az `onSnow` szerint: az új településen a `grassPoints()`-ból, a sík pályán is onnan. Teszt: tests/ambient.test.mjs.

- [ ] Teszt: `"on"` mellett az új településen 14 varjú van, mind `onSnow` helyen; `"off"` mellett 0 varjú, a galambok száma változatlan (7).
- [ ] Teszt: a sík pályán `"on"` mellett is vannak varjak.
- [ ] Teszt: a szerelőt egy varjú mellé téve `stepBirds` után a varjú `fly` állapotú; 10 s léptetés után újra `idle`, és `onSnow` helyen van.
- [ ] Teszt: `"on" → "off"` váltás után a következő `stepAmbient`-ben eltűnnek a varjak.
- [ ] FAIL, implementálás, PASS, commit.

### Task 6: Hóesés

**Fájlok:** új src/snowfall.js (`G.flakes`, `stepSnowfall(dt)` a loop-ból, `drawSnowfall()` a renderer-ből, 0,008 méretű `0xffffff` kockák, `FLAT` alatt, így nincs árnyékuk). A pelyhek száma minőségi szintenként `[120, 250, 400]`. A havazó (40–90 s) és a szünetelő (30–80 s) szakaszok váltakoznak, a dobozt a kamera fókusza (`G.me`) körüli ±4 egység, 2,5 magasság adja. Teszt: tests/snowfall.test.mjs.

- [ ] Teszt: `"on"` mellett, havazás közben a pelyhek száma a minőségi szinthez illik; 100 lépés után mind a dobozon belül van; `"off"` mellett 0 pehely rajzolódik; a szünetben a rajzolt pelyhek száma 0-hoz tart.
- [ ] FAIL, implementálás, PASS, commit.

### Task 7: Dokumentáció, böngészőteszt, kézi próba

**Fájlok:** docs/JATEK.md (új „Karácsonyi téma” szakasz), src/menu.js (egy mondat a kézikönyvben a témáról), docs/ARCHITEKTURA.md (forrástérkép: winter.js, prints.js, snowfall.js), docs/FEJLESZTES.md (tesztmátrix), tests/browser.mjs (téli eset).

- [ ] Böngészőteszt: `__game.G.theme="on"`; egy képkocka `testHooks.cube` hívásaiban van `0xeef2f6` és fenyőszín; `"off"` mellett nincs; a többi eset `"off"` témával fut.
- [ ] `npm test`, `npm run build`; az előnézeti lap bezárása után `npm run test:browser`.
- [ ] Kézi próba friss játékkal a http://localhost:5173 címen: nappal és este (`clockOverride`), FPS és izometrikus nézet, lábnyomok fakulása, varjak felrebbenése, fa és bódék, a hálózati pontok láthatósága havon, menükapcsoló.
- [ ] Commit.
