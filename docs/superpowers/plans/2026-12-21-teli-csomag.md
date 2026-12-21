# Téli csomag – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (alágensek nélkül, a felhasználó kérésére). Lépések: `- [ ]`.

**Goal:** Esc után visszaálló egérrögzítés; több, részletesebb fa és fenyők; több főtéri járókelő; téli izzók a jeles légkábeleken; télapó-szán; ikonos gombsáv és súgó.

**Architecture:** Vite + ES-modulok, közös állapot a `G`-n, mellékhatás csak `setup…`-ban. A rajz a meglévő `cube()` voxel-renderelővel készül, a téli elemek `winterOn()` alatt.

**Tech Stack:** Vite 8, Three.js 0.187.0, node:test (`npm test`), Puppeteer-alapú `npm run test:browser`.

**Spec:** docs/superpowers/specs/2026-12-21-teli-csomag-design.md

## Global Constraints

- Node ≥ 22.12; Three.js 0.187.0; nincs új függőség, CDN vagy háttérszolgáltatás.
- A field3 mentés változásához visszafelé kompatibilis betöltés + regressziós teszt régi mintával (tests/fixtures/).
- Kézi próba csak a http://localhost:5173 címen, friss játékkal; a 127.0.0.1:5173 mentése érintetlen.
- Felhasználói szöveg magyar; új panelművelet az `actions` térképbe; innerHTML-be felhasználói adat nem kerül.
- Szövegcsere-szkript előtt LF sorvég, utána prettier.

## Review Focus

- Esc rögzített egérnél (panel nélkül) továbbra is csak felold, nem kér újra rögzítést → teszt a Task 1-ben.
- Esc a Chrome várakozási idején belül: a kérés a várakozás végén ismétlődik, nem vész el → teszt a Task 1-ben (`lockRetryDelay` útvonal).
- Régi mentés (`treeLayout: 1`, 3 elemű fák) betöltése: a régi fák megmaradnak, újak csak szabad helyre kerülnek → Task 2.
- Izzók jel nélküli kábelen nem világítanak, nyáron (téma ki) nem rajzolódnak → Task 3.
- Az egyszerűbb grafikában (quality) kevesebb fa-kocka és figura, nincs látható lassulás → Task 2–3 (darabszám-teszt).

---

### Task 1: Esc-rögzítés (`feature/esc-rogzites`)

**Files:** Modify `src/pointer.js`, `src/keyboard.js`; Test `tests/click.test.mjs`, `tests/browser.mjs`.

**Interfaces:** Produces `G.scriptExit: boolean` (a legutóbbi feloldás a játék `exitPointerLock()`-ja volt); `shouldResume({relock, playing, locked, active, scriptExit})`.

- [ ] Teszt: `shouldResume({...ok, active:false, scriptExit:true}) === true`; `active:false, scriptExit:false` → false; Esc-billentyű nyitott panelnél nem törli a `G.relock`-ot (keyboard onKeyDown, dom-shim).
- [ ] Futtatás: `npm test` → FAIL.
- [ ] Megvalósítás: `release()` exitPointerLock előtt `G.scriptExit = true`; pointerlockchange-ben rögzítéskor false; Esc nyitott panelnél `hide()` a `relock` megtartásával (csak panel nélkül `release()`).
- [ ] `npm test` → PASS; böngészőteszt-eset: panel nyit → Esc → `requestPointerLock` hívódik.
- [ ] Commit.

### Task 2: Fák és fenyők (`feature/fak-fenyok`, az 1-ből)

**Files:** Modify `src/town.js` (ültetés, `treeLayout: 2`), `src/scenery.js` (`garden` → fajta szerinti rajz); Test `tests/town.test.mjs`, régi minta `tests/fixtures/field3-noplan.json`.

**Interfaces:** fa = `[x, y, méret, fajta?]`, fajta: 0 lombos, 1 kis fenyő, 2 közepes fenyő, 3 nagy fenyő (hiányzó = régi index%3 szabály).

- [ ] Teszt: új településen a fák száma ≥ a mostani 1,6-szorosa; van 1, 2 fajta és pontosan egy 3-as; régi mentés betöltése után minden régi fa megvan, `treeLayout == 2`.
- [ ] FAIL → megvalósítás (sűrűbb fasor, kert-fenyők, nagy fenyő a főtér/park szabad pontján; részletesebb lomb: ágszintek, vastagodó törzs, téli hósapka) → PASS.
- [ ] Commit.

### Task 3: Járókelők, izzók, szán (`feature/teli-izzok-szan`, a 2-ből)

**Files:** Modify `src/population.js` (téli főtéri sétálók, `MAX_HUMANS`), légkábel-rajz (`src/renderer.js` `cableSegment` környéke), Create `src/sleigh.js`; Test `tests/crowd.test.mjs`, `tests/winter.test.mjs`, új `tests/sleigh.test.mjs`.

**Interfaces:** `bulbsOn(cable): boolean` (téma be és van jel); `sleighAt(t): {x,y,z,a}|null`, periódus 240 s ± 30 s, repülés 18 s.

- [ ] Tesztek: télen több főtéri szereplő, mint nyáron; izzó csak jeles kábelen, téma be; `sleighAt` a repülési ablakon kívül null, belül a pályán belül halad.
- [ ] FAIL → megvalósítás → PASS. Commit.

### Task 4: Ikonos gombsáv (`feature/ikonos-gombsav`, a 3-ból)

**Files:** Create `src/keyicons.js` (`keyIcon(label): string` SVG/HTML), Modify `src/loop.js`, `src/help.js`, `src/style.css`, `src/menu.js`, `docs/JATEK.md`; Test új `tests/keyicons.test.mjs`, `tests/help.test.mjs`.

- [ ] Teszt: `keyIcon("E")` betűs sapka; `"E nyomva"` → nyitott környíl (`class="hold"`); `"Kattintás"` → egér 3 gombbal, a bal `class="on"`; `"Középső gombbal húzva"` → a középső telített.
- [ ] FAIL → megvalósítás → PASS; dokumentáció (H, HUD, kézikönyv, JATEK.md) frissítés; commit.

### Zárás

- [ ] `npm test`, `npm run build`, `npm run test:browser` (előnézeti lap bezárva) zöld.
- [ ] Kézi próba http://localhost:5173: FPS, panel → Esc → rögzítés vissza; fák, izzók, szán (gyorsított időzítéssel a konzolból), ikonok.
