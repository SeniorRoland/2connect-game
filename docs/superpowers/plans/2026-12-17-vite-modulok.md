# Átállás Vite-ra és ES-modulokra – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 2Connect Vite-tal futó és épülő, ES-modulokból álló, többfájlos játék lesz Three.js 0.187.0-val, a viselkedés és a mentés változatlan.

**Architecture:** A mostani 19 klasszikus szkript modullá válik, fájlonkénti felosztással. A több modulból írt `let` változók egy közös `G` objektumra kerülnek (`src/state.js`), a függvények és állandók exportáltak. Mellékhatás (eseménykezelő, képkocka-ciklus, WebGL-renderer) csak a `src/main.js` belépési pontból induló `setup…` függvényekben van, így a logikai modulok Node-ban is importálhatók. A panelgombok `data-action` attribútumot kapnak, egy delegált kezelő hívja az `actions` térkép műveleteit.

**Tech Stack:** Vite ^8.3.8 (Rolldown), three 0.187.0, Node ≥ 22.12, node:test, playwright-core 1.51.1 (telepített Chrome), Prettier 3.5.3.

**Spec:** `docs/superpowers/specs/2026-12-17-vite-modulok-design.md`

## Global Constraints

- Fejlesztői szerver: `http://127.0.0.1:5173`, `strictPort: true` (más host vagy port = másik mentés).
- Build: `dist/`, `base: './'`, a `three` külön darabban (`build.rolldownOptions.output.codeSplitting.groups`, név `three`, teszt `/node_modules[\\/]three/`).
- three pontosan `0.187.0`, vite `^8.3.8`; a `package-lock.json` frissül.
- A `localStorage.field3` szerkezete (`g, me, van, angle, hand, start, mode`) nem változik.
- Felület, üzenetek, dokumentáció magyarul; rövid angol függvénynevek maradnak.
- Felhasználótól származó adat DOM API-val / `textContent`-tel jelenik meg (CLAUDE.md).
- A játékmenet, a grafika és az irányítás nem változik.
- Commit csak a `feature/vite-modulok` ágra.

## Review Focus

1. **Régi mentés ugyanazon a címen:** a `127.0.0.1:5173`-on futó régi változat `field3` mentése az új változatban ugyanazzal az állással töltődik be – Task 5 böngészőtesztje (régi mentés újratöltése) és Task 6 kézi próbája védi.
2. **Minden panelgomb működik:** az inventori, a raktér, a vizsgálat, a menü és a kötéstálca minden `data-action` neve regisztrált művelet – Task 3 tesztje.
3. **Kötéstálca húzás és kattintás:** húzással és kattintással is létrejön a kötés, az osztó beszerelhető és leválasztható – Task 3 és Task 5.
4. **Almappából kiszolgált build:** a `dist/` más útvonal alól is betölt (relatív hivatkozások) – Task 5 a buildet statikus kiszolgálóról, almappa nélkül, Task 6 kézzel almappából ellenőrzi.
5. **Three.js 0.187 fényereje:** a jelenet nem lesz észrevehetően sötétebb vagy fakóbb – Task 6 képernyőkép-összevetés a korábbi változattal.

---

### Task 1: Vite, three 0.187.0 és projektváz

**Files:**
- Create: `vite.config.js`, `start.bat`, `index.html` (a `src/index.html` helyett, gyökérben), `src/main.js` (ideiglenesen: a régi szkriptek betöltése nélkül csak `import "./style.css"`)
- Modify: `package.json`, `package-lock.json`, `.claude/launch.json`, `.gitignore`
- Delete: `src/index.html`, `scripts/build.mjs`, `scripts/serve.mjs`

**Interfaces:**
- Produces: `npm run dev` (vite), `npm run build` (vite build), `npm run preview` (vite preview, `127.0.0.1:4173`), `index.html` → `<script type="module" src="/src/main.js">`.

- [ ] **Step 1:** `package.json`: dependencies `three: "0.187.0"`; devDependencies `vite: "^8.3.8"`, a meglévő prettier és playwright-core marad; `"type": "module"`; scripts: `dev: "vite"`, `start: "vite"`, `build: "vite build"`, `preview: "vite preview"`, `test` és `test:browser` változatlan névvel, `format` kiegészítve a `index.html vite.config.js` fájlokkal. `npm install` → lockfájl frissül.
- [ ] **Step 2:** `vite.config.js` a Global Constraints értékeivel (`server: { host: '127.0.0.1', port: 5173, strictPort: true }`, `preview: { host: '127.0.0.1', port: 4173, strictPort: true }`, `build.target: 'es2022'`, `chunkSizeWarningLimit: 1500`).
- [ ] **Step 3:** `index.html` a gyökérben: a `src/index.html` DOM-váza (`#world`, `#hud`, `header`, `footer`, `#tip`, `aside hidden`), `lang="hu"`, cím változatlan, egyetlen modulszkript. `start.bat` a petike mintájára (első indításkor `npm install`, majd `npm run dev`).
- [ ] **Step 4:** Ellenőrzés: `npm run build` hibátlan, `dist/index.html` és `dist/assets/*.js` keletkezik.
- [ ] **Step 5:** Commit: „Vite és three 0.187.0 bevezetése”.

### Task 2: Forrás átírása ES-modulokra (kódátalakító)

**Files:**
- Modify: minden `src/*.js`
- Create: `src/main.js` (belépési pont), `src/scene3d.js` (WebGL-renderer lusta létrehozása)
- Rename: `src/bootstrap.js` tartalma a `src/main.js`-be kerül, a fájl megszűnik
- Tool (nem kerül a repóba): kódátalakító szkript a scratchpadben, `@babel/parser` + `@babel/traverse`

**Interfaces:**
- Produces: `src/state.js` → `export const G` (minden korábbi, bárhol újraírt felső szintű `let`: `g, sel, view, start, live, active, rot, z, dx, dy, S, W, H, hits, drag, pitch, keys, doorOpen, wheelTurn, wheelSpin, vehicleSpeed, verts, mode, ride, hand, me, van, angle, project, near, notice, until, phase, chosen, last, turn, scale, cursor, soft, pending, edge, vertical, ox, oy, people, populationMap, fading, ghostCount, grassMap, grassLayout, cargoSection, trayChosenSide` – a pontos listát az átalakító állítja elő az újraírások alapján); az állandók (`cv, c, ui, pick, types, sizes, splitterTypes, boxTypes, $`) exportáltak.
- Produces: `src/scene3d.js` → `export let renderer; export function startRenderer(): void` (a `$("world")` vásznon hozza létre a `THREE.WebGLRenderer`-t; a `world3`, `fps`, `ortho`, `mesh`, `sun` továbbra is modulbetöltéskor jön létre, mert GL-kontextus nélkül is létrehozhatók).
- Produces: `setupKeyboard()` (keyboard.js), `setupPointer()` (pointer.js), `setupLoop()` (loop.js: `requestAnimationFrame(frame)`), és a `main.js` sorrendje: `startRenderer()` → mentés visszaállítása (a régi bootstrap logikája) → `setupKeyboard()` → `setupPointer()` → `setInterval(save, 2000)` → `setupLoop()`.
- Produces: `window.__game = { G, ...minden modul exportja }` a `main.js`-ben (hibakereséshez és a böngészőteszthez).

- [ ] **Step 1: Átalakító megírása.** Algoritmus (ezt a terv rögzíti, mert a szignatúrából nem következik):
  1. A `src/index.html` szkriptsorrendjében összefűzi a fájlokat egy programmá, fájlonkénti kezdő/vég offsetekkel (pontosan úgy, ahogy a böngésző egy közös globális környezetben futtatta).
  2. Babel hatókörelemzéssel gyűjti a program szintű kötéseket. A `let` kötés, amelynek bármely fájlban van `constantViolation`-je, `G` mezővé válik; a többi `let` `const`-tá.
  3. Minden ilyen `G` kötésre mutató hivatkozást (és értékadást) `G.név`-re cserél; rövidített objektum-tulajdonságnál (`{ g }` mintában vagy literálban) `név: G.név` lesz. Árnyékolt helyi nevekhez nem nyúl (a hatókörelemzés miatt).
  4. Fájlonként: minden felső szintű `function`/`const` exportált; a más fájlban deklarált, ott használt nevekre `import { … } from "./fájl.js"` sor kerül; `THREE` használatánál `import * as THREE from "three"`; `G` használatánál `import { G } from "./state.js"`.
  5. Szövegszintű cserékkel (offsetekből, hátulról előre) írja vissza a fájlokat, utána `npx prettier --write src`.
- [ ] **Step 2: Kézi utómunka.** `bootstrap.js` → `main.js` a fenti sorrenddel; `keyboard.js` `onkeydown/onkeyup/onblur` és `pointer.js` vászon-eseményei a `setup…` függvényekbe; `runtime.js` renderer-létrehozása a `scene3d.js`-be; `loop.js` záró `requestAnimationFrame(frame)` hívása a `setupLoop`-ba és a `frame` végén marad. Modulbetöltéskor egyik modul se olvasson `G` mezőt, ami csak `fresh`/betöltés után létezik.
- [ ] **Step 3: Ellenőrzés.** `npm run build` hibátlan; `npm run dev` mellett a böngészőpanelen a játék betölt, a konzolban nincs hiba, W/A/S/D, V, M, B, I, H működik. (A szöveges `onclick` gombok ekkor még nem működnek – Task 3.)
- [ ] **Step 4:** Commit: „Forrás átírása ES-modulokra, közös G állapottal”.

### Task 3: Panelgombok delegált eseménykezeléssel

**Files:**
- Create: `src/actions.js`
- Modify: `src/runtime.js` (`btn`), `src/equipment.js`, `src/menu.js`, `src/tray.js`, `src/main.js`
- Test: `tests/actions.test.mjs`

**Interfaces:**
- Produces: `btn(label: string, action: string, ...args: (string|number|boolean)[]) => string` – `<button data-action="…" data-args='[…]'>` (az argumentumok JSON-ként, HTML-escape-elve).
- Produces: `src/actions.js` → `export const actions: Record<string, (...args) => void>` és `export function setupActions(root: HTMLElement): void` – delegált `click`, `change`, `dragstart`, `dragover`, `drop` kezelő a `ui` (aside) elemen. A kattintásnál `data-action` + `data-args`; `change`-nél a `data-change` + az elem értéke/`checked`; húzásnál `data-drag-side` / `data-drop-side` + az elem `id`-je. A `event.stopPropagation()`-t igénylő helyek (`splitter-add`, `cut-action`, `unlink`, `splitter-toggle`) `data-stop` attribútumot kapnak.
- Műveletnevek (a mostani hívások alapján): `hide, transfer, showCarried, cancelCable, equip, equipAndAct, tray, repair, cut, fault, restart, trayUndoSel, traySwap, trayOneToOne, trayCutPair, trayReset, traySetFilter, trayExpandPaszmas, trayPort, trayCut, trayRemoveLink, trayRemoveSplitter, trayInstall, trayTogglePaszma, toggleSplitterChoices, trayCable, trayTableFilter`. A `restart` a menü „Újrakezdés” gombjának kifejezését végzi (`fresh(1…20 közé szorított #count)`, `G.g.boxes = 24`, `save()`); a `trayUndoSel` a `trayUndo(node(G.sel))`.

- [ ] **Step 1: Failing test** – `tests/actions.test.mjs`:
  ```js
  test("minden panelgomb regisztrált műveletet hív", async () => {
    // DOM-helyettesítő a tests/dom-shim.mjs-ből (Task 4 is használja), majd import
    // fresh(8); inventory("cable"); showCarried(); inspect(node("O1")); menu();
    // O1-en box=true, két él, tray(); a G-ben tárolt utolsó ui.innerHTML-ekből
    const names = [...html.matchAll(/data-(?:action|change)="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(names.length > 15);
    for (const n of names) assert.equal(typeof actions[n], "function", n);
    assert.doesNotMatch(html, /\son(click|change|drag\w*|drop)=/);
  });
  ```
- [ ] **Step 2:** Futtatás: `node --test tests/actions.test.mjs` → FAIL (nincs `actions.js`).
- [ ] **Step 3:** `btn`, `actions`, `setupActions` megvalósítása; a fenti helyek átírása; `main.js` hívja a `setupActions(ui)`-t. Új, felhasználótól származó szöveg nem kerül `innerHTML`-be.
- [ ] **Step 4:** `node --test tests/actions.test.mjs` → PASS.
- [ ] **Step 5:** Kézi próba a böngészőpanelen: raktér felvétel/visszatétel, inventori választás, vizsgálat, H menü hibaszimuláció, kötéstálcán kattintásos és húzásos kötés, osztó beszerelése és leválasztása, kötés bontása a táblázatban, szűrő jelölőnégyzet.
- [ ] **Step 6:** Commit: „Panelgombok delegált eseménykezeléssel”.

### Task 4: Node-tesztek átállítása modulimportra

**Files:**
- Create: `tests/dom-shim.mjs`
- Modify: `tests/network.test.mjs`, `package.json` (`test`: `node --test tests/*.test.mjs`)

**Interfaces:**
- Produces: `tests/dom-shim.mjs` → `installDom(): void` – `globalThis.document` (`querySelector`/`getElementById` egy hamis elemet ad: `hidden`, `innerHTML`, `style`, `getContext(){}`, `querySelector(){ return null }`, `querySelectorAll(){ return [] }`, `addEventListener(){}`), `globalThis.performance` megvan; `localStorage` nincs (a `save` `try`-ban fut).
- Consumes: a Task 2 exportjai (`fresh`, `node`, `fib`, `trace`, `splitterDepth`, `upgradeTown`, `roadDistance`, `roads`, `treeAllowed`, `plantTrees`, `houseFloors`, `houseLabel`, `ensureInventory`, `transfer`, `equip`, `act`, `cut`, `cancelCable`, `trayInstall`, `trayRemoveSplitter`, `trayUndo`, `trayConnect`, `trayFiberStatus`, `isoView`, `isoHeading`, `vehicleStep`) és `G`.

- [ ] **Step 1:** A `setup(count)` és `inventorySetup()` ugyanazt a visszatérési alakot adja, mint ma (a tesztesetek törzse nem változik): `installDom()`, egyszeri dinamikus import, majd minden hívásnál `fresh(count)` és a `G` mezők alaphelyzetbe állítása (`hand = ""`, `near`, `ride = false`, `doorOpen = true`, `me = {x:-0.5,y:0}`, `van = {x:0,y:0,a:0}`, `keys = {}`, `start = null`, `notice = ""`). A régi `panel`/`tray` felülírás helyett az üzenet a `G.notice`-ből olvasható (`getMessage`), a panel a hamis `ui`-ba ír. A `vehicleStep` és `isoHeading` tesztek importot használnak.
- [ ] **Step 2:** `npm test` → mind a 27 korábbi eset és az új actions teszt PASS. Ha egy eset a `tray()` hamis DOM-on bukik el, a `drawTrayLines` kapjon `if (!svg) return;` őrt – a teszteset nem módosul.
- [ ] **Step 3:** Commit: „Node-tesztek modulimporttal”.

### Task 5: Böngészőteszt a buildelt változaton

**Files:**
- Modify: `tests/browser.mjs`, `src/renderer.js` (tesztkampó)
- Create: `tests/static-server.mjs`

**Interfaces:**
- Produces: `tests/static-server.mjs` → `serve(dir: string): Promise<{ url: string, close(): Promise<void> }>` – `127.0.0.1`, véletlen port, MIME a kiterjesztés szerint, `Access-Control-Allow-Origin: *` (a sandbox-iframe „null” originről tölti a modulokat).
- Produces: `src/renderer.js` → `export function setCubeSink(fn: ((...args) => void) | null): void` – ha be van állítva, a `cube` a hívást oda adja tovább rajzolás helyett (a mostani `cube = …` felülírás pótlása a jelenettesztben).
- A tesztben: `run(target, fn, arg)` segéd, amely a `fn` forrását `with (__game.G) with (__game) { … }` keretben értékeli ki (nem szigorú módú `evaluate` szöveg), így a meglévő `evaluate` törzsek (`g`, `me`, `turn = t`, `fresh(8)`) változatlanok maradhatnak; a `waitForFunction` hívások ugyanígy.

- [ ] **Step 1:** A teszt elején `vite build` (a `vite` JS API `build()` hívásával), majd `serve("dist")`; minden `pathToFileURL("dist/index.html")` helyett `server.url`; a sandbox-iframe `frame.setContent(bundle())` helyett `<iframe sandbox="allow-scripts" src="${server.url}">`.
- [ ] **Step 2:** Az `evaluate`/`waitForFunction` hívások a `run` segéden át; a jelenetteszt `cube` felülírása `setCubeSink`-re cserélve.
- [ ] **Step 3:** `npm run test:browser` → „WebGL, FPS, bekötés, beágyazott vezérlés OK”. A régi mentés újratöltése és a `field3` alapú esetek változatlanul zöldek.
- [ ] **Step 4:** Commit: „Böngészőteszt a Vite-builden”.

### Task 6: Three.js 0.187 vizuális egyezés és dokumentáció

**Files:**
- Modify: `src/runtime.js` / `src/scene3d.js` (csak ha a fények hangolása kell), `README.md`, `CLAUDE.md`, `docs/ARCHITEKTURA.md`, `docs/FEJLESZTES.md`, `.claude/launch.json`

- [ ] **Step 1:** Képernyőkép ugyanarról a mentésről a `develop` ág régi buildjén (`git worktree` a scratchpadben, régi `npm run build` + `dist/index.html`) és az új dev szerveren, izometrikus és FPS nézetben. Ha a fényerő vagy a színek láthatóan eltérnek, a `sun`/`HemisphereLight` intenzitását kell hangolni, amíg egyezik.
- [ ] **Step 2:** Kézi próbák a FEJLESZTES.md kiadási táblázata szerint (V/egér/Esc, forgatás, autó, raktér, inventori, kötéstálca, hibaszimuláció, frissítés félkész kábelnél), plusz: `dist/` kiszolgálása almappából (`npx vite preview --base` nélkül: a `dist` bemásolva egy `x/` almappába és statikus kiszolgálással megnyitva) betölt.
- [ ] **Step 3:** Dokumentáció: README (gyorsindítás `npm run dev` / `start.bat`, a `dist` már nem önálló fájl, kiszolgálót igényel; a mentés a `127.0.0.1:5173` címhez kötött), CLAUDE.md (az „önálló offline HTML” és a „ne válts modulmódra” szabály helyett: ES-modulok, `G` állapot, `data-action` gombok, `main.js` belépési pont, Vite parancsok), ARCHITEKTURA.md (futtatási modell, forrástérkép modulokkal, `actions.js`, `scene3d.js`, `window.__game`), FEJLESZTES.md (tesztek: `tests/*.test.mjs`, dom-shim, statikus kiszolgáló; hibakeresés `__game`-mel).
- [ ] **Step 4:** `npm test`, `npm run build`, `npm run test:browser` → mind zöld.
- [ ] **Step 5:** Commit: „Three.js 0.187 egyeztetés és dokumentáció”.
