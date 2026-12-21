# Teljes képernyő mód – megvalósítási terv

> **Agentnek:** inline végrehajtás (superpowers:executing-plans), alágensek nélkül. A lépések jelölőnégyzetesek.

**Cél:** kapcsolható teljes képernyő (ikonsor + K), Keyboard Lock-os Esc-elfogással és nyers egérmozgással.

**Felépítés:** új `src/fullscreen.js` (tiszta segédek + `setupFullscreen`); a `pointer.js` `lockPointer` segéde kéri a nyers rögzítést; a `keyboard.js` Esc-ága elfogott módban tippet ad.

**Spec:** `docs/superpowers/specs/2026-12-21-teljes-kepernyo-design.md`

## Globális megkötések

- Teljes képernyőn kívül minden viselkedés változatlan (a nyers egér is csak a módban él).
- Körös tartalék vezérlés nincs; mellékhatás csak `setup…` függvényben; új panelművelet az `actions` térképben; közös állapot a `G`-n (`G.fullscreen`, `G.escLocked`).
- Kézi próba csak http://localhost:5173.

## Figyelendő esetek

1. A `keyboard.lock` hiányzik (Firefox, Safari) → teljes képernyő van, `G.escLocked` hamis, az Esc a mostani ág szerint fut (`fullscreen.test`: „billentyűzár nélkül…”).
2. A `keyboard.lock` elutasít → ugyanaz, kivétel nélkül (`fullscreen.test`).
3. A `requestPointerLock` szinkron `NotSupportedError`-t dob vagy azzal utasít el → sima kérés (`pointer-raw.test`).
4. Más hibával utasít el → a meglévő `refused` ág fut (`pointer-raw.test`).
5. A `fullscreenEnabled` hamis → nincs ikon, a K hatástalan (`toolbar.test`, `fullscreen.test`).

---

### 1. feladat: fullscreen.js és nyers rögzítés

**Fájlok:** új `src/fullscreen.js`, `tests/fullscreen.test.mjs`; módosul `src/pointer.js`, új `tests/pointer-raw.test.mjs`; `src/main.js` (setup + `window.__game`).

**Felület:**
- `fullscreenSupported(doc = document): boolean` – `!!doc.fullscreenEnabled && typeof doc.documentElement?.requestFullscreen == "function"`
- `escCaptured(s): boolean` – `!!(s.fullscreen && s.escLocked)`
- `enterFullscreen(doc, nav): Promise<{ fullscreen, escLocked }>` – belépés, majd `nav.keyboard?.lock(["Escape"])`, minden hibát tűr
- `toggleFullscreen(): Promise` – a `G`-t frissíti, üzenet (`say`) Esc-zár nélküli belépéskor
- `setupFullscreen()` – `fullscreenchange`: `G.fullscreen`, kilépéskor `G.escLocked = false` + `keyboard.unlock()`, belépéskor rögzített egérnél `lockPointer(cv, true)`
- `pointer.js`: `lockPointer(el, raw, onFail): void` – `raw` esetén `{ unadjustedMovement: true }`; `NotSupportedError` (szinkron vagy ígéret) → `el.requestPointerLock()`; más hiba → `onFail()`

- [ ] Tesztek: támogatás (igen / `fullscreenEnabled: false` / nincs `requestFullscreen`), `escCaptured` táblázat, `enterFullscreen` sikeres zárral → `{true,true}`, `keyboard` nélkül → `{true,false}`, elutasító zárral → `{true,false}`, elutasított teljes képernyő → `{false,false}`; `lockPointer` négy esete (szinkron NSE, ígéretes NSE, `undefined` visszatérés, más hiba → `onFail`), `raw=false` → opció nélküli hívás.
- [ ] Futtatás → bukik (nincs modul).
- [ ] Megvalósítás, `request()` → `lockPointer(cv, G.fullscreen, refused)`.
- [ ] `npm test` zöld, commit.

### 2. feladat: Esc, K, ikonsor, súgó, kézikönyv, JATEK.md

**Fájlok:** `src/keyboard.js`, `src/toolbar.js`, `src/actions.js`, `src/help.js`, `src/menu.js`, `docs/JATEK.md`; tesztek: `tests/toolbar.test.mjs`, `tests/help.test.mjs`, új eset a `tests/fullscreen.test.mjs`-ben az Esc-döntéshez.

**Felület:**
- `escAction(s): "tip" | "release" | "hide"` a `fullscreen.js`-ben – `s = { panel, play, fullscreen, escLocked }`: panel/nem játék → `"hide"`; játék + `escCaptured` → `"tip"`; különben `"release"`.
- `toolbarButtons(s)`: `s.fsSupported` esetén ötödik gomb `{ action: "toggleFullscreen", key: "K", label: "Teljes képernyő · K" | "Kilépés a teljes képernyőből · K", pressed: !!s.fullscreen, disabled: false }`.
- Tipp szövege: „Az egér elengedéséhez tartsd nyomva az Esc-et.”

- [ ] Tesztek: `escAction` táblázat; ikonsor 4 gomb támogatás nélkül, 5 támogatással, `actions.toggleFullscreen` függvény; súgó FPS-ben K-sort és teljes képernyőn „Esc nyomva” leírást mutat.
- [ ] Bukás ellenőrzése, megvalósítás, prettier, `npm test`, commit.

### 3. feladat: ellenőrzés

- [ ] `npm run build`, `npm run test:browser` (előnézeti lap zárva).
- [ ] Kézi próba localhost:5173: ikon megjelenik, K/ikon kapcsol, súgó és kézikönyv szövege; mit nem lehet itt ellenőrizni (valódi teljes képernyő + rögzítés) → összegzésbe.
