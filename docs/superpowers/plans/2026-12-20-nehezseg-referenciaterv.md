# Nehézségi szintek és referenciaterv – megvalósítási ütemterv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Cél:** Könnyű, Normál és Nehéz szint választható. A pályához referenciaterv készül, a kezdőkészlet ebből számolódik. Hiánynál tipp jár, a végén győzelmi panel és tervréteg jelenik meg.

**Architektúra:**
- Új, tiszta logikai modul: `src/planner.js`, DOM és Three.js nélkül. Tartalma: tervszámolás, tervből szálkötések építése, befejező terv, tippszöveg.
- A `town.js` `freshLevel` függvénye a tervből tölti fel a készletet.
- A `network.js` `trace()` függvénye jelzi a győzelmet a `G.g.won` beállításával és a `G.onWin` hívásával.
- A panelek, a billentyűk, a térképréteg és a betöltés a meglévő UI-modulokban kap helyet.

**Technológia:** Vite 8 ES-modulok, Three.js 0.187.0 (nem érintett), `node --test`, playwright-core böngészőteszt.

**Spec:** `docs/superpowers/specs/2026-12-20-nehezseg-referenciaterv-design.md`

## Globális megkötések

- Magyar felület és dokumentáció. Rövid angol függvénynevek.
- A közös állapot a `G` objektumon él. Mellékhatás (eseménykezelő, `G.onWin` beállítása) csak a main.js-ből hívott kódban lehet.
- A panelgombok `btn(felirat, művelet, ...arg)` alakúak, a műveletek az actions.js `actions` térképébe kerülnek. Szöveges onclick nincs.
- Az új modult a main.js `window.__game` fogantyújába is fel kell venni.
- A field3 mentésben a `difficulty`, a `plan` és a `won` elhagyható mező. A régi mentés változatlan készlettel töltődik be.
- Költségképlet, az XP-vel azonos:
  - kábel: hossz × [1, 1.3, 1.8, 2.4][k];
  - doboz: 0,8;
  - osztó: 0,6 + 0,2 × méret.
- Kábeltípusok szálszáma: `types[k][0]*types[k][1]` = 1, 4, 12, 24. Osztóméretek: `sizes` = [2, 4, 8]. Egy dobozban legfeljebb 2 osztószint lehet.
- Engedett élek: `KO OO OA AO AA OH AH`. Minden pontba legfeljebb egy él fut be.
- Szintek:

  | Szint | Előfizetők | Összetétel (családi ház / társasház / panelház) | Tartalék | Nem használt típusból |
  |---|---|---|---|---|
  | easy | 6 | 5 / 1 / 0 | +30% | 2 db |
  | normal | 12 | `mix(12)` | +15% | 1 db |
  | hard | 20 | 11 / 5 / 4 | +5% | 0 db |

- Tartalék: `ceil(terv × (1+p))`, de legalább terv + 1 minden használt tételből.
- A tervszámolás 20 háznál legfeljebb ~100 ms.
- Éles mentést teszt nem használ. Kézi próbát csak a localhost:5173 címen szabad végezni (memória: kézi próba külön originen).

## Kritikus pontok (Review Focus)

1. **Részben épített hálózat a befejező tervben.** Ilyen az összevissza kötött tálca, a ház kábele kisebb típusú a szükségesnél, vagy szakadt él. A befejező terv nem dobhat hibát, és nem számolhat negatív hiányt. A tesztet a 4. feladat tartalmazza.
- **Régi, 2-es geometriájú (classic) mentés** apartments mező nélküli házakkal. A tervnek el kell készülnie, és megépíthetőnek kell lennie. Teszt: 1. és 3. feladat.
- **Győzelem után bontás, majd újra teljes lefedés.** A győzelmi panel nem jelenhet meg újra, mert a `won` megmarad. Teszt: 5. feladat.
- **Elérhetetlen ház**, például ha nincs O vagy A pont a környéken. Az alaprajzon nem fordul elő, de a planner ilyenkor a legközelebbi pontot használja, korlát nélkül. Ennek a következménye mindössze a magas költség. Teszt: 1. feladat, kézzel összeállított mini pálya.
- **Panelház 20 lakással egyetlen 4×6-os bekötéssel**, a ház előtti oszlopon 1:8 + 1:8 két szinten. A terv érvényes kell legyen. Teszt: 1. feladat, mini pálya.

---

### 1. feladat: Tervszámoló és tervépítő (`src/planner.js`)

**Fájlok:**
- Létrehozás: `src/planner.js`
- Teszt: `tests/planner.test.mjs` (mintája: `tests/network.test.mjs`, `installDom` + `bound`)

**Interfészek:**
- Felhasznál: `network.js`: `apartmentCount`, `fib`, `trace`, `node`; `state.js`: `G`, `types`, `sizes`; `ids.js`: `HUB`.
- Létrehoz:
  - `planReference(g) → Plan`, ahol a Plan:
    ```js
    {
      edges: [{ a, b, k, fibers }],
      splitters: { [id]: [{ size, level }] },
      boxes: [id],
      totals: { cables: [4], boxes, split: [3] },
      cost,
    }
    ```
    A `fibers` a bejövő élen használt szálak száma.
  - `planCost(plan) → number`
  - `buildPlan(g, plan) → g2`: mélymásolaton dolgozik, az eredeti `g` érintetlen marad.
  - `cableFor(fibers) → k`: a legkisebb k, amelyre `types[k]` szálszáma ≥ fibers. Ha fibers > 24, `-1`.
  - `fanout(m) → [{ size, level, parent }]`: osztókonfiguráció m kimenethez (2 ≤ m ≤ 64).

- [ ] **1. lépés: Bukó tesztek írása**

  `tests/planner.test.mjs`:
  - `cableFor`: 1→0, 2→1, 4→1, 5→2, 12→2, 13→3, 24→3, 25→-1.
  - `fanout`:
    - 1→[];
    - 3 → egy 1:4;
    - 8 → egy 1:8;
    - 9 → 1:2 az 1. szinten és két 1:8 vagy egy 1:8 + egy 1:2 a 2. szinten, legalább 9 kimenettel;
    - 64 → 1:8 és nyolc 1:8;
    - minden esetben legfeljebb 2 szint, és a kimenetek összege ≥ m.
  - `"a referenciaterv megépítve minden házat aktivál"`: 10 ismétlés, `town.fresh(n)` n ∈ {6, 12, 20}, utána `freshClassic(20)`. A `buildPlan(G.g, planReference(G.g))` eredményét `G.g`-be téve `trace()` után minden H aktív.
  - `"a terv nem módosítja a pályát"`: a `JSON.stringify(G.g)` a hívás előtt és után azonos.
  - `"totals = a terv elemszáma"`:
    - `cables[k]` = élek száma k szerint;
    - `boxes` = `boxes.length`;
    - `split[i]` = osztók száma `sizes[i]` szerint.
  - `"cost = planCost"`. A `planCost` a globális képlettel számol.
  - `"20 háznál 100 ms alatt"`: `performance.now()` különbség < 100, `fresh(20)`.
  - Mini pálya (Review Focus): KP, egy O 30 egység távolságban, egy 20 lakásos H. A terv érvényes, a H éle `k=3`, és az O-n két szintű osztás van.

- [ ] **2. lépés: Futtatás – bukik**

  Parancs: `node --test tests/planner.test.mjs`. Várt eredmény: FAIL (a modul nem létezik).

- [ ] **3. lépés: A `planReference` megvalósítása**

  Algoritmus, mert a teszt nem határozza meg egyértelműen:
  1. **Bekötés.** Minden H a legkisebb `hossz × súly[cableFor(lakás)]` költségű O vagy A ponthoz kapcsolódik.
  2. **Gerinc.** A fa kezdetben `{KP}`. Ismételten azt a még be nem kötött bekötési pontot csatolom, amelyik a fa valamely csúcsához a legközelebb van. KP-hoz csak O csatolható, A-ra a KP után O vagy A. Ha egy A pont csak a KP-hoz volna a legközelebb, a legközelebbi O-n át csatolódik, ez az O is bekerül a fába.
  3. **Szálak (alulról felfelé).** Egy v pont gyerekigénye: H-gyereknél a lakásszám, pontgyereknél a gyerek bejövő szálszáma. Ezek összege R. A bejövő f szál jelöltjei: `{ R, ceil(R/2), ceil(R/4), ceil(R/8), ceil(R/16), ceil(R/32), ceil(R/64) }`, f ≤ 24.

     A kimeneteket f csoportba osztom egyenletesen; a csoportméretek különbsége legfeljebb 1. Egy csoport egyedül egyetlen gyerek szálaiból is állhat, vegyesen is. Az 1 méretű csoport közvetlen kötés, a nagyobb csoport `fanout(méret)`.

     Azt az f-et választom, amelynél a bejövő kábel `hossz × súly[cableFor(f)]` és a v pont osztóinak költsége együtt a legkisebb. A KP gyerekei is így számolnak (a KP-n nincs doboz és osztó).
  4. **Doboz.** Minden O és A, amelyből él indul.
  5. **Javítás.** Legfeljebb 3 kör, vagy 60 ms:
     - minden H-t kipróbálok a 4 legközelebbi O vagy A pontra;
     - minden fa-csúcsot kipróbálok egy másik, nem leszármazott, engedett szülőre;
     - a gyerek nélküli O és A levelet elhagyom.

     Akkor fogadom el a változást, ha a teljes újraszámolt költség csökken.

- [ ] **4. lépés: A `buildPlan` megvalósítása**

  A `structuredClone(g)` másolaton dolgozik:
  - Az élek `{a, b, id: ++serial, k}` alakúak.
  - A H a `box=true`, `boxType="Lakáselosztó"` és `boxId` mezőket kapja, ahogy az equipment.js-ben.
  - Az O és A pont `box=true` lesz.
  - A 3. lépés csoportjai szerint jönnek létre a `links`:
    - közvetlen kötés: `[be, ki, "Átmenő"]`;
    - osztóbemenet: `[be, "S1", "Csatlakozó"]`;
    - osztókimenet: `["S1·j", ki, "Csatlakozó"]`;
    - 2. szint: `["S1·j", "S2", "Csatlakozó"]`.
  - Közben töltődnek a `sp` és a `splitters[i] = {id, tech: "PLC", size}` mezők.
  - A szálazonosító a `fib(e)[j]`. A H éle esetén csak az első `lakásszám` szál kap kötést.

- [ ] **5. lépés: Futtatás – zöld**

  Parancs: `node --test tests/planner.test.mjs`, majd `npm test`. Várt eredmény: minden PASS.

- [ ] **6. lépés: Commit**

  `git add -- src/planner.js tests/planner.test.mjs && git commit -m "Referenciaterv-számoló és tervépítő (planner.js)"`

---

### 2. feladat: Nehézségi szintek a pályagenerálásban

**Fájlok:**
- Módosítás: `src/town.js`
- Teszt: `tests/town.test.mjs`

**Interfészek:**
- Felhasznál: `planReference(g)` (1. feladat).
- Létrehoz:
  - `LEVELS = { easy, normal, hard }`. Egy elem alakja: `{ name: "Könnyű" | "Normál" | "Nehéz", count, want: { houses, flats, panels }, reserve, spare }`.
  - `freshLevel(level)`: beállítja a `G.g.difficulty`, `G.g.plan`, `G.g.stock`, `G.g.boxes`, `G.g.split` és `G.g.splitFBT` mezőket.
  - `stockFromPlan(totals, level) → { stock, boxes, split, splitFBT }`.
- A `fresh(count, opts)` második, elhagyható paramétere `opts = { want, nearest }`. A régi hívás `fresh(count)` változatlanul működik.

- [ ] **1. lépés: Bukó tesztek írása**
  - `"freshLevel: házszám és összetétel"`:
    - easy: 6 előfizető, ebből 1 flat, 0 panel;
    - normal: 12 előfizető, `mix(12)`;
    - hard: 20 előfizető, ebből 4 panel és 5 flat;
    - a `difficulty` mindhárom esetben beállítódik.
  - `"easy: típusonként a KP-hoz legközelebbi telkek"`: az 5 családi ház telke a `LAYOUT.lots` house telkei közül a KP-tól mért 5 legkisebb távolságú. A flat ugyanígy.
  - `"hard: minden szinten van előfizető"`: a `levelAt` értékei a H-kon {0, 1, 2}.
  - `"a készlet a terv + tartalék"`, mindhárom szinten:
    - minden k-ra, ahol `plan.totals.cables[k] > 0`: `stock[k] ≥ max(ceil(t×(1+p)), t+1)`;
    - ahol `t = 0`: `stock[k] == spare`;
    - ugyanez a `boxes` és a `split` mezőre.
  - `"splitFBT = spare méretenként"`. Az én döntésem: a terv PLC-vel dolgozik, az FBT a választható többlet.
  - `"fresh(count) régi hívás változatlan"`: a meglévő tesztek zöldek maradnak.

- [ ] **2. lépés: Futtatás – bukik**

  Parancs: `node --test tests/town.test.mjs`.

- [ ] **3. lépés: Megvalósítás**

  A `fresh` belseje a `want`-ot a `mix(count)` helyett az `opts.want` mezőből veszi. Ha az `opts.nearest` igaz, a `shuffle` helyett a KP-tól mért távolság szerinti sorrend dönt.

  A `freshLevel` lépései:
  1. meghívja a `fresh(L.count, {want: L.want, nearest: level == "easy"})` függvényt;
  2. `G.g.plan = planReference(G.g)`;
  3. `Object.assign(G.g, stockFromPlan(...), {difficulty: level})`.

  A `fresh` saját `stockFor` hívása maradhat, mert a `freshLevel` utána felülírja.

- [ ] **4. lépés: Futtatás – zöld**

  `npm test`.

- [ ] **5. lépés: Commit**

  `git add -- src/town.js tests/town.test.mjs && git commit -m "Nehézségi szintek: freshLevel, készlet a referenciatervből"`

---

### 3. feladat: Mentés és betöltés, régi mentések

**Fájlok:**
- Módosítás: `src/planner.js`, `src/main.js`
- Létrehozás: `tests/fixtures/field3-noplan.json`
- Teszt: `tests/planner.test.mjs`

**Interfészek:**
- Létrehoz: `ensurePlan(g) → g`. Ha a `g.plan` hiányzik, kiszámolja. A készlethez, a `difficulty`-hez és a `won`-hoz nem nyúl.

- [ ] **1. lépés: A régi minta rögzítése**

  A develop-ágon levő kóddal (a mostani `fresh(8)`) készítsd el egyszer a `{g, me, van, angle, hand, start, mode}` JSON-t. Ehhez a dom-shim-es node szkriptet a scratchpadban futtasd, ne a repóban. Az eredményt mentsd a `tests/fixtures/field3-noplan.json` fájlba. A mintában van 2 kiépített él (KO és OH), hogy ne üres hálózat legyen.

- [ ] **2. lépés: Bukó teszt írása**

  `"régi mentés: terv pótlása, készlet változatlan"`:
  - a minta `g`-jére `ensurePlan` fut;
  - a `plan.totals` megvan;
  - a `stock`, `boxes`, `split` és `splitFBT` értéke a betöltés előtti;
  - a `difficulty` undefined;
  - `buildPlan` + `trace` mellett minden H aktív.

  Ugyanez `freshClassic(20)` alapon, a `plan` és `difficulty` törlésével.

- [ ] **3. lépés: Futtatás – bukik, majd megvalósítás**

  A `main.js` betöltő `try` blokkjában a `migrateIds` után, a `trace()` előtt fusson le az `ensurePlan(G.g)`.

  Mentés nélküli első induláskor a `fresh(8)` helyére a `freshLevel("normal")` kerül, a `catch` ágban is.

  A `window.__game` fogantyúba bekerül a `planner`.

- [ ] **4. lépés: Futtatás – zöld**

  `npm test`.

- [ ] **5. lépés: Commit**

  `git add -- src/planner.js src/main.js tests/planner.test.mjs tests/fixtures/field3-noplan.json && git commit -m "Régi mentések: referenciaterv pótlása betöltéskor"`

---

### 4. feladat: Befejező terv és tippszabály

**Fájlok:**
- Módosítás: `src/planner.js`
- Teszt: `tests/planner.test.mjs`

**Interfészek:**
- Létrehoz:
  - `completionNeeds(g) → { cables: [4], boxes, split: [3] }`. Csak az új anyagot számolja, minden érték ≥ 0.
  - `available(g) → azonos alakú objektum`. Értéke a raktér + inventori: kábel = `stock[k] + carried.cables[k]`, doboz = `boxes + carried.boxes[0]`, osztó = `split[i] + splitFBT[i] + carried.splitters[0][i] + carried.splitters[1][i]`.
  - `shortage(g) → boolean`. Igaz, ha van inaktív H, nincs `won`, van `g.difficulty`, és valamely tételben a `completionNeeds` nagyobb az `available`-nél.
  - `hintText(g) → string[]`: anyagmérleg-sorok, egy eltérésmondat és egy emlékeztető.
  - `usedTotals(g) → { cables: [4], boxes, split: [3] }`: a beépített anyag.

- [ ] **1. lépés: Bukó tesztek írása**
  - `"üres hálózat: completionNeeds = plan.totals"`: `freshLevel("normal")` után a két érték egyenlő.
  - `"pozitív: elvont anyag → shortage"`: `freshLevel("easy")`, utána a `stock` összes 1×1-es kábele 0. Ha a terv használ 1×1-et, a `shortage` igaz.
  - `"elutasított: elég anyag → nincs shortage"`: a kezdőkészlettel `shortage(g) === false`.
  - `"elutasított: minden ház aktív → nincs shortage"`: a `buildPlan` által épített g-n, üres készlettel is false.
  - `"elutasított: régi mentés (nincs difficulty) → nincs shortage"`.
  - `"részben épített hálózat"` (Review Focus):
    - kézzel 1 KO él, egy H-hoz kisebb típusú él, egy szakadt (`bad`) él;
    - a `completionNeeds` nem dob hibát, és minden érték ≥ 0;
    - a túl kicsi típusú él helyett 1 nagyobb kábel szerepel az igényben.
  - `"bontás után újraszámol"`: hiányos állapotból a `stock` visszaadásával (a kábeltörlés szimulálásával) a `shortage` false lesz.
  - `"hintText nem árul el helyet"`: egyik sor sem tartalmaz pont-azonosítót. Ellenőrzés: `/\b[OAH]\d+\b|KP/` nem illeszkedik.

- [ ] **2. lépés: Futtatás – bukik**

- [ ] **3. lépés: Megvalósítás**

  A `completionNeeds` az 1. feladat 2–4. lépését használja rögzített fával:
  - a meglévő élek adottak;
  - az él nélküli, inaktív H-k a legközelebbi, a fához tartozó vagy oda csatolható pontra kerülnek;
  - a meglévő él f-je legfeljebb a típusának szálszáma. Ha a H éle kevesebb szálú a lakásszámnál, egy `cableFor(lakás)` kábel kell helyette.

  Az igény:
  - új élek + cserekábelek;
  - méretenként az osztóigény a pont meglévő osztói (`n.sp`) nélkül, alsó korlát 0;
  - doboz a doboz nélküli, élt indító O és A pontokra.

  Javítókör nincs.

  A `hintText` eltérésmondatát a `usedTotals − plan.totals` legnagyobb relatív eltérésű tétele adja, sablonokkal. Például:
  - „A referenciaterv N db 1:8 osztóval dolgozik, te M db-bal.”
  - „N bekötésed nagyobb kábeltípus, mint amit a lakásszám kér.”

  Az emlékeztető: „A bontott kábel és osztó visszakerül a raktárba.”

- [ ] **4. lépés: Futtatás – zöld**

  `npm test`.

- [ ] **5. lépés: Commit**

  `git add -- src/planner.js tests/planner.test.mjs && git commit -m "Befejező terv és tippszabály"`

---

### 5. feladat: Győzelem, menü, tipp panel, HUD

**Fájlok:**
- Módosítás: `src/network.js`, `src/menu.js`, `src/actions.js`, `src/loop.js` (HUD), `src/keyboard.js`, `src/main.js`
- Teszt: `tests/network.test.mjs`, `tests/actions.test.mjs`

**Interfészek:**
- Felhasznál: `freshLevel`, `LEVELS`, `shortage`, `hintText`, `usedTotals`, `planCost`.
- Létrehoz:
  - a `trace()` végén `checkWin()`: ha van H, és mindegyik aktív, és a `G.g.won` hiányzik, akkor `G.g.won = Date.now()` és `G.onWin?.()`;
  - `winPanel()` és `hintPanel()`, a menu.js-ben;
  - a következő akciók: `newGame(level)`, `showHint`, `showPlanMap`, `keepBuilding`.

- [ ] **1. lépés: Bukó tesztek írása**
  - `"győzelem egyszer"`:
    - `buildPlan` után `trace()`: a `won` beállítódik, és a hamis `G.onWin` egyszer hívódik;
    - egy él törlése és visszaállítása, majd újabb `trace()`: nem hívódik újra.
  - `"betöltéskor nincs utólagos panel"`: `G.onWin` nélkül a `trace()` csendben beállítja a `won`-t.
  - Akciók: a `newGame("easy")` hívás után `G.g.difficulty == "easy"`. Az `actions` tartalmazza a `newGame`, `showHint`, `showPlanMap` és `keepBuilding` elemeket.
  - A menü HTML-je tartalmazza a `data-action="newGame"` attribútumot három szinttel, és nem tartalmazza az `id=count` mezőt.

- [ ] **2. lépés: Futtatás – bukik**

- [ ] **3. lépés: Megvalósítás**

  **Menü.** A `#count` és a „Újrakezdés” helyére a „Új játék (felülírja a mentést):” felirat és három gomb kerül: `btn(L.name, "newGame", key)`. A `restart` akció törlendő; ha teszt hivatkozik rá, a tesztet is frissítsd.

  **Győzelmi panel:**
  - Cím: „Minden ház bekötve!”.
  - Tartalom:
    - a szint neve, vagy szabad játékban „Szabad játék”;
    - az XP;
    - „Költséged a referenciaterv X%-a”: `round(100 × jelenlegi / plan.cost)`, ahol a jelenlegi költség a meglévő élek, dobozok és osztók `planCost`-képlettel számolt összege;
    - anyagmérleg-táblázat: tétel, terv, saját;
  - Gombok: „Referenciaterv a térképen” (`showPlanMap`), „Új játék” (`menu`), „Tovább építek” (`keepBuilding` = `hide`).

  **Tipp panel:** a `hintText` sorai. A szöveget DOM-mal építsd fel, `textContent`-tel.

  **HUD.** A header a város neve után a szint nevét mutatja. Ha a `shortage(G.g)` igaz, megjelenik: `<b class="warn">Kevés az anyag – Tipp (J)</b>`. A `shortage` értékét a `trace()` számolja ki, és a `G.shortage` mezőbe teszi; nem képkockánként számolódik.

  **Billentyűk.** A `j` megnyitja a `hintPanel`-t, ha a `G.shortage` igaz, különben üzenet jelenik meg: „Most elég az anyag a befejezéshez.”. A `main.js` a betöltés és az első `trace()` után állítja be: `G.onWin = () => { winPanel(); save(); }`.

- [ ] **4. lépés: Futtatás – zöld**

  `npm test`.

- [ ] **5. lépés: Commit**

  `git add -- src/network.js src/menu.js src/actions.js src/loop.js src/keyboard.js src/main.js tests/network.test.mjs tests/actions.test.mjs && git commit -m "Győzelmi panel, nehézségválasztó menü, tipp és HUD-jelzés"`

---

### 6. feladat: Referenciaterv-réteg a térképen, súgó, dokumentáció, böngészőteszt

**Fájlok:**
- Módosítás: `src/map.js`, `src/keyboard.js`, `src/help.js`, `src/loop.js` (térkép alsó sáv), `docs/JATEK.md`, `docs/FEJLESZTES.md`, `tests/help.test.mjs`, `tests/browser.mjs`

**Interfészek:**
- Létrehoz:
  - a `G.planLayer` (boolean) mezőt;
  - `drawPlan(X, Y, s)`, a map.js-ben.

- [ ] **1. lépés: Bukó tesztek írása**
  - A help.test: a térkép nézet bejegyzései a `won` esetén tartalmazzák az `["R", "referenciaterv"]` párt, egyébként nem. A `helpEntries` `s` paramétere ehhez egy új `won` mezőt kap.
  - A browser.mjs új lépése, localhost-on és tiszta tárolóval:
    1. „Könnyű” új játék;
    2. a `__game` fogantyún a `buildPlan` eredményének betöltése, majd `trace()`;
    3. megjelenik a „Minden ház bekötve!” panel;
    4. a „Referenciaterv a térképen” gombra a térkép nyílik meg `G.planLayer === true` mellett;
    5. az R kikapcsolja a réteget;
    6. a konzolban nincs hiba.

- [ ] **2. lépés: Futtatás – bukik**

- [ ] **3. lépés: Megvalósítás**

  **Térkép.** A `map()` a játékos élei után rajzol, ha `G.planLayer && G.g.won`:
  - a `plan.edges` szaggatott (`setLineDash([8, 6])`), 3 px vonallal, típusszínnel: `["#5b8def", "#9b59b6", "#e67e22", "#c0392b"][k]`;
  - a dobozos pontokon kis négyzet;
  - az osztós pontokon felirat, például „1:8 ×2”.

  **Billentyű.** Térkép nézetben az `r` kapcsolja a réteget, csak `won` esetén. Előtte ellenőrizd, hogy az `r` máshol nem foglalt.

  **Alsó sáv és súgó.** A térkép alsó sávja és a súgó `won` esetén kiegészül ezzel: „R referenciaterv”.

  **Dokumentáció:**
  - A `docs/JATEK.md` új fejezetet kap „Nehézség, győzelem és tipp” címmel: szintek táblázata, tartalék, tippszabály, J billentyű, győzelmi panel, R réteg, régi mentések szabad játékként.
  - A „Kezelés” táblázat két új sort kap: J és R.
  - A `docs/FEJLESZTES.md` tesztmátrixa új sorokat kap: planner, szintek, tipp, győzelem, régi mentés.

- [ ] **4. lépés: Teljes ellenőrzés**

  Parancsok: `npm test`, `npm run build`, `npm run test:browser`. Várt eredmény: minden zöld.

  Kézi próba a localhost:5173 címen: mindhárom szint indul; Könnyűn végigépítés; a győzelmi panel; az R réteg; a J tipp elvont készlettel.

- [ ] **5. lépés: Commit**

  `git add -- src/map.js src/keyboard.js src/help.js src/loop.js docs/JATEK.md docs/FEJLESZTES.md tests/help.test.mjs tests/browser.mjs && git commit -m "Referenciaterv-réteg, súgó és kézikönyv"`
