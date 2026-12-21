# Teljes képernyő mód – rövid terv

## Cél és indok

A felhasználó azt szeretné, hogy az egérkezelés minél inkább a játéké legyen.
Böngészőben ez teljesen nem érhető el, a kapcsolható teljes képernyő mód azonban két dolgot ad:

1. **Esc-elfogás (Keyboard Lock):** teljes képernyőn a rövid Esc a játéké.
   Nyitott panelt bezár, az egér rögzítve marad.
   Az egeret csak a hosszan nyomva tartott Esc engedi el, ezt a Chrome maga kezeli.
2. **Nyers egérmozgás:** a rögzítés `requestPointerLock({ unadjustedMovement: true })` hívással történik, így nem érvényesül az operációs rendszer egérgyorsítása.
   Ha ez nem támogatott, a játék a sima rögzítést kéri.

## Döntések (a felhasználóval egyeztetve)

- **Kapcsoló:** új ikon a jobb felső ikonsorban és a **K** billentyű.
- **Rövid Esc** teljes képernyőn, panel nélkül, játék közben: az egér rögzítve marad, és megjelenik egy tipp: „Az egér elengedéséhez tartsd nyomva az Esc-et.”
- **Emlékezés nincs:** a mód minden alkalommal kézzel kapcsolható be.
- **Firefox és Safari:** a kapcsoló ott is megjelenik, és teljes képernyőt ad, de Esc-elfogás nélkül.
  Ott az Esc a megszokott módon kilép; erről belépéskor rövid üzenet szól.
  Ahol a teljes képernyő nem érhető el (`document.fullscreenEnabled` hamis, például iPhone vagy tiltott iframe), nincs ikon, és a K sem csinál semmit.

## API-tények (MDN, Context7)

- A `navigator.keyboard.lock(codes)` csak Chromiumban létezik, és csak teljes képernyőn hat.
  Felhasználói mozdulat kell hozzá.
  Lehetséges hibái: `AbortError`, `InvalidAccessError`, `InvalidStateError`.
  Teljes képernyőn a hosszú Esc lép ki.
- A `requestPointerLock(options)` Chromiumban ígéretet ad vissza.
  Ha nincs `unadjustedMovement`-támogatás, `NotSupportedError` érkezik, szinkron hibaként vagy elutasításként; ekkor a sima kérés következik.
  A Firefox és a Safari figyelmen kívül hagyja az opciót.
- Rögzített egérnél a `requestPointerLock` újrahívható új opciókkal.

## Megközelítés

Egyetlen ésszerű út van: egy új `src/fullscreen.js` modul.
Ennek mellékhatás nélküli segédfüggvényei tesztelhetők, a figyelőket pedig a `setupFullscreen()` köti be.
Elvetett változatok:
- A `requestFullscreen({ keyboardLock: "browser" })` új szabvány, még kevés helyen működik. A kérés a `navigator.keyboard.lock`-ot írta elő.
- A canvas teljes képernyőre vitele eltüntetné a HUD-ot és a paneleket.

## Felépítés

- `src/fullscreen.js`:
  - `fullscreenSupported(doc)`
  - `isFullscreen(doc)`
  - `escCaptured(s)`: igaz, ha teljes képernyő van és a billentyűzár sikerült
  - `toggleFullscreen()`: belépéskor `document.documentElement.requestFullscreen()`, utána `navigator.keyboard?.lock(["Escape"])` hibatűréssel; kilépéskor `exitFullscreen()` és `keyboard.unlock()`
  - `setupFullscreen()`: `fullscreenchange` figyelő, amely frissíti a `G.fullscreen` és a `G.escLocked` értékét, kilépéskor törli a zárat, belépéskor pedig rögzített egérnél nyers mozgásra kéri újra a rögzítést
- `src/pointer.js`:
  - `lockPointer(el, raw)`: `raw` esetén `{ unadjustedMovement: true }`, `NotSupportedError`-nál (szinkron vagy elutasítás) sima kérés, más hibánál a meglévő `refused` ág
  - a `request()` ezt hívja `raw = G.fullscreen` értékkel
  - a várakozási idő, az ismétlés és a tipp változatlan
- `src/keyboard.js`:
  - Esc játék közben panel nélkül: `escCaptured` esetén `preventDefault`, tipp, nincs `release()`; egyébként minden a mostani
  - panelnél `hide()`, mint most, és `preventDefault`, hogy teljes képernyőn ne lépjen ki
  - **K** kapcsol
- `src/toolbar.js`: ötödik ikon („Teljes képernyő · K” / „Kilépés a teljes képernyőből · K”), csak támogatásnál. Az `actions.js` térképébe bekerül a `toggleFullscreen`.
- A H súgó, a kézikönyv (`src/menu.js`) és a `docs/JATEK.md` is frissül.

## Nem cél

- Körös tartalék vezérlés.
- Emlékezés a módra.
- Más billentyűk elfogása.
- Az egérérzékenység állítása.
- A teljes képernyőn kívüli viselkedés módosítása, beleértve a nyers egérmozgást: az is csak a módban él.

## Tesztek

Node-tesztek, álobjektumokkal:
- támogatásfelismerés
- `escCaptured`
- `lockPointer`: szinkron `NotSupportedError`, elutasított ígéret, ígéret nélküli visszatérés, más hiba
- billentyűzár-hiba tűrése
- ikonsor támogatással és anélkül
- Esc-ág elfogott és nem elfogott módban
- súgó és kézikönyv szövege

A böngészőteszt zöld marad. Valódi teljes képernyő és egérrögzítés csak a felhasználó Chrome-jában próbálható ki.
