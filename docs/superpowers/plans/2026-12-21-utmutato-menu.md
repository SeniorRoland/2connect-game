# Útmutató, O menü, betűtípus, favicon – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (natív végrehajtás, alágens nélkül – a felhasználó kérése). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** külön Útmutató panel ikonsor-gombbal és U billentyűvel; a szűk O menü opciógombos témaválasztóval; Patrick Hand betű; saját favicon.

**Architecture:** új `src/guide.js` (tiszta adat: `guideSections()`, megjelenítés: `guide()` a meglévő `panel()`-lel). A `menu()` szűkül. A betű `@fontsource/patrick-hand` importtal a main.js-ből, a favicon a `public/`-ból relatív hivatkozással.

**Tech Stack:** Vite 8, ES-modulok, node:test + dom-shim, Playwright (test:browser).

**Spec:** `docs/superpowers/specs/2026-12-21-utmutato-menu-design.md`

## Global Constraints

- Panelgomb: `btn(felirat, művelet, ...args)`; új művelet az `src/actions.js` `actions` térképébe; szöveges onclick nincs.
- Nincs CDN; `npm run build` relatív hivatkozású dist.
- `@fontsource/patrick-hand` pontosan `5.3.0`.
- Kézi próba csak `http://localhost:5173` (a 127.0.0.1:5173 mentése érintetlen).

## Review Focus

- Útmutató nyitva, U újra: nem nyit duplán, Esc bezárja (a `panel()` adja; böngészőteszt nyomja az Esc-et).
- Téma-gomb kattintás után a menü újrarajzol és az új aktív gomb kiemelt (Task 2 teszt).
- U panel nyitva / térképen / kezdőképernyőn: nem nyit (a billentyű a `ui.hidden` és `view=="play"` őr után van; a toolbar gomb `disabled` ha `view` nem `play`).
- Kis képernyőn (mobil) az ikonsor hat ikonnal sem lóg ki (kézi próba 375 px).
- A dist-ben a favicon és a woff2 relatív úton töltődik (build utáni grep).

---

### Task 1: Útmutató modul, U billentyű, ikonsor-gomb

**Files:** Create `src/guide.js`; Modify `src/toolbar.js`, `src/actions.js`, `src/keyboard.js`, `src/help.js`, `src/main.js` (`window.__game`), `src/style.css`; Test `tests/guide.test.mjs`, `tests/toolbar.test.mjs`, `tests/help.test.mjs`.

**Interfaces:** Produces `guideSections(): {title, intro?: string[], steps?: string[], keys?: [string,string][]}[]` és `guide(): void` (G.view = "guide", panel „Útmutató”); toolbar elem `{action:"guide", key:"U"}` a súgó előtt.

- [ ] Teszt: `guideSections()` három része „A cél”, „Így működik”, „Irányítás”; a lépések 4–6 db; az Irányítás tartalmazza a V, H, M, O, U, E nyomva, I sorokat; `guide()` után `ui.innerHTML` tartalmazza `<h2>Útmutató` és `kbd class="cap` (keyIcon), hossza < 4000 karakter.
- [ ] toolbar teszt: sorrend `switchView V, toggleSound N, guide U, toggleHelpButton H, toggleMap M`; `guide` disabled ha view ≠ play.
- [ ] help teszt: utolsó négy `["N","U","O","H"]`-re bővül (`M,N,U,O,H` vége), O leírása „menü: hang, téma, új játék”.
- [ ] Futtatás: bukik. Megvalósítás (könyv SVG ikon), `keyboard.js`: `if (k == "u") guide();`. Futtatás: zöld. Commit.

### Task 2: Szűk O menü opciógombos témával

**Files:** Modify `src/menu.js`, `src/style.css`; Test `tests/winter.test.mjs`, `tests/actions.test.mjs`, `tests/browser.mjs`.

- [ ] Teszt (winter): `menu()` HTML-ben három `data-action="setTheme"` gomb `["auto"]`,`["on"]`,`["off"]` argumentummal, felirat „Automatikus”, „Mindig karácsony”, „Soha”; pontosan egy `aria-pressed="true"` és az a `G.theme`-é; `actions.setTheme("on")` után az újrarajzolt menüben az „on” a pressed. Nincs `data-change=setTheme`, nincs „Izometrikus nézetben” útmutatószöveg; van `data-action="hide"` „Bezárás” gomb, `toStart`, `setVolume`.
- [ ] Böngészőteszt: O → cím „Menü”, nincs útmutatószöveg; U → „Útmutató” panel Esc-kel zár; a `#tools [data-action=guide]` kattintásra is nyit; a súgóban `U\s*útmutató`.
- [ ] Megvalósítás, futtatás, commit.

### Task 3: Dokumentáció

- [ ] JATEK.md: új U sor, O sor átírva, ikonsor leírás; ARCHITEKTURA.md: guide.js sor, toolbar sor; FEJLESZTES.md: guide.test. Commit.

### Task 4: Betűtípus és favicon

**Files:** `package.json`/lock (`@fontsource/patrick-hand@5.3.0`), `src/main.js` (`import "@fontsource/patrick-hand/index.css"`), `src/style.css` (`body { font-family: "Patrick Hand", system-ui, sans-serif }`), `public/favicon.svg`, `public/favicon-32.png`, `index.html` (`<link rel="icon" href="./favicon.svg" type="image/svg+xml">` + png), Test `tests/assets.test.mjs`.

- [ ] Teszt: index.html-ben relatív (`./`-os vagy `/`-os, a Vite átírja) favicon link; `public/favicon.svg` létezik és `viewBox="0 0 32 32"`; package.json függőség `5.3.0`; main.js importálja a betűt.
- [ ] Megvalósítás; build után a `dist/index.html` favicon-hivatkozása relatív, a `dist/assets`-ben `patrick-hand-latin-ext` woff2. Commit.

### Task 5: Ellenőrzés

- [ ] `npm test`, `npm run build`, `npm run test:browser` a feature/utmutato-menu ágon; kézi próba képpel `http://localhost:5173` (Útmutató, O menü, téma, betű, favicon).
