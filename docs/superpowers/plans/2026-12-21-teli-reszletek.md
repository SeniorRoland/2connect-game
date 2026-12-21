# Téli részletek – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (natív, alágens nélkül). Lépések: `- [ ]`.

**Goal:** egérikon-javítás, térkép-jelmagyarázat, KP előtti fa eltávolítása, valamint téli szán-csóva + Hohohó, hullócsillag, téli szökőkút és részletes karácsonyfa.

**Architecture:** minden rajz a meglévő `cube`/`glowAt` voxelrajzolóval, tiszta, Node-ból tesztelhető függvényekkel; a hangfájl a meglévő AudioContextbe töltődik a `setupAudio` útján; a jelmagyarázat DOM API-val épül.

**Tech Stack:** Vite 8, Three.js 0.187.0, node:test.

**Spec:** docs/superpowers/specs/2026-12-21-teli-reszletek-design.md

## Global Constraints

- Nyári (`winterOn()` hamis) pálya változatlan, kivéve 1. egérikon, 4. térkép, 5. KP előtti fa.
- Nincs CDN; a hang `public/sounds/hohoho.ogg`, relatív úton (`import.meta.env.BASE_URL`).
- Mellékhatás csak `setup…` függvényben; közös állapot `G`-n.
- A field3 mentés szerkezete nem változik.
- Sorvég LF a szövegcserélő előtt, utána `npm run format`.

## Review Focus

- Téma futás közbeni váltása (O menü): a szökőkút vize és a fa csúcsa azonnal követi → a tesztek `G.theme`-t váltva rajzolnak.
- Hangfájl nem tölthető be (file://, 404): a csengő szól, kivétel nincs → `loadHohoho` hibát elnyel (teszt hamis fetch-csel).
- Régi mentés a KP előtti fával: betöltés után nincs fa a sávban → `cleanTrees` teszt.
- Térkép győzelem előtt: nincs R gomb és referenciaterv-sor → `mapLegend(false)`/`mapFoot(false)` teszt.
- Hullócsillag nappal / izometrikus nézetben: nem látszik → `meteorAt` csak sötétben ad értéket.

---

### Task 1: Egérikon

**Files:** Modify `src/keyicons.js`, `src/style.css`; Test `tests/keyicons.test.mjs`

- [ ] Teszt: `"egér: görgő külön jellel, húzásnál nyíl, jobb gomb"`: `keyIcon("Görgő")` tartalmaz `class="wheel on"` és két `class="arrow"` elemet, nincs `class="b mid on"`; `keyIcon("Középső gombbal húzva")` `b mid on` + `class="drag"`; `keyIcon("Jobb gombbal húzva")` `b right on`, a bal nem; `keyIcon("Kattintás")` nem tartalmaz `drag`-et. A régi „Görgő · + − 0” állítást (`mid` telített) cseréld `wheel on`-ra.
- [ ] Futtasd: `node --test tests/keyicons.test.mjs` → FAIL.
- [ ] `MOUSE` értékei `{btn, kind}` alakúak (`kind`: `click|drag|wheel`); `mouse(btn, kind)` a viewBox-ot 22×24-re bővíti húzásnál (jobbra kis négyirányú nyíl `path.drag`), görgőnél a középső gomb helyén lekerekített `rect.wheel.on` és fölötte/alatta `path.arrow` háromszög. CSS: `.wheel.on, .arrow { fill: currentColor }`, `.drag { fill:none; stroke: currentColor }`.
- [ ] Teszt zöld; képen ellenőrizd a böngészőben (alsó sáv, H, U), hogy a kitöltés látszik.
- [ ] Commit: „Egérikon: görgő és húzás külön jellel”.

### Task 2: Térkép jelmagyarázat és alsó sáv

**Files:** Modify `src/map.js`, `src/loop.js`, `src/style.css`, `index.html` (üres `<aside id="legend" hidden>`); Test `tests/map.test.mjs` (új)

**Interfaces:** `mapLegend(won: boolean) → Array<{swatch: "label"|"line"|"dash"|"arrow"|"box", color: string, text: string}>`; `mapFoot(won) → Array<[key, label]>`.

- [ ] Teszt: `mapFoot(false)` = `[["M","Vissza"]]`; `mapFoot(true)` tartalmazza `["R","Referenciaterv"]`-et. `mapLegend(false)` szövegei között „KP központ”, „O oszlop”, „A akna”, „H ház”, „Szerelő”; kábelszínek a rajzzal azonosak: `#00a46e` (van jel), `#d69a16` (nincs jel), `#f12035` (szakadás); pontszínek `#04785d`, `#344960`, `#c73541`; nincs `dash`. `mapLegend(true)` tartalmaz `dash` sort a `PLAN_COLORS` színeivel és `box` sort.
- [ ] FAIL, majd implementálás: a rajzoló színeket konstansokba emeld (`CABLE`, `NODE`), ezekből épül a lista (egy igazságforrás). A loop.js térképnézetben a `mapFoot` elemeit ugyanazzal a `.act` + `keyIcon` jelöléssel rendeli; a `#legend`-et `renderLegend(won)` tölti DOM API-val (textContent), csak változáskor, és csak `G.view=="map"`-ben látszik, jobb felül.
- [ ] Teszt zöld; commit: „Térkép: jelmagyarázat, ikonos alsó sáv”.

### Task 3: KP előtti fa

**Files:** Modify `src/town.js`; Test `tests/town.test.mjs`

- [ ] Teszt `"a KP bejárata előtt nem állhat fa"`: `town.fresh(8)`, a KP (`LAYOUT.hub`) előtti, az út felé eső pont (kézi próbán azonosított fa helye) `treeAllowed` = false; egy 3 egységgel arrébb eső szabad pont továbbra is true; egy oda beírt fa `cleanTrees()` után eltűnik.
- [ ] FAIL; `treeAllowed`-ba a KP előtti téglalap tiltása (helyét és méretét kézi próbán, a fa tényleges koordinátájából rögzítsd).
- [ ] Zöld; commit: „KP előtt nem áll fa”.

### Task 4: Hullócsillag

**Files:** Modify `src/stars.js`; Test `tests/stars.test.mjs`

**Interfaces:** `meteorAt(t: number, dark: number) → null | {az, alt, len, fade}`; `METEOR_GAP=[60,180]`, `METEOR_LIFE=1`.

- [ ] Teszt: 0–3600 s között sötétben (`dark=1`) 20–60 hullócsillag (felfutó élek száma), mindegyik ≤ 1,2 s; `dark=0`-nál mindig null; determinisztikus (két hívás azonos).
- [ ] FAIL; implementálás a sleigh.js `rand` mintájára; a `setupStars`-ban egy `THREE.Line` (két vertex, átlátszó anyag), amelyet a csillagok frissítése képkockánként a `meteorAt` alapján helyez és halványít; ha null vagy a csillagok nem látszanak, rejtett.
- [ ] Zöld; commit: „Hullócsillag az esti égen”.

### Task 5: Szán fénycsóva és Hohohó

**Files:** Modify `src/sleigh.js`, `src/audio.js`, `src/main.js` (ha kell), README.md; Create `public/sounds/hohoho.ogg` (a letöltött #2077); Test `tests/sleigh.test.mjs`, `tests/assets.test.mjs`

**Interfaces:** `sleighTrail(t, n=14) → Array<{x,y,h,f}>` (f: 0 friss … 1 kihunyó); `export const HOHOHO_URL = import.meta.env?.BASE_URL + "sounds/hohoho.ogg"` (Node-ban `"./sounds/hohoho.ogg"`).

- [ ] Teszt: repülés közben `sleighTrail(t)` pontjai a `sleighAt(t - k*0.08)` helyek, `f` növekvő, a legfrissebb a szánhoz 0,4-en belül; repülésen kívül üres. `drawSleigh` télen glow-színt (`TRAIL`) rajzol, nyáron semmit. Asset-teszt: `public/sounds/hohoho.ogg` létezik, `OggS` fejléc, < 100 KB.
- [ ] FAIL; implementálás: csóva `glowAt`-tal, pontonként zsugorodó arany-fehér kocka. Audio: `setupAudio` után a fájl `fetch`+`decodeAudioData`, hibát elnyel; `audioTick` a repülés kezdetén (új `start`) egyszer lejátssza `0.5 * distanceGain(...,20)` hangerővel. README: forrás, szerző, CC0.
- [ ] Zöld; commit: „Télapó: fénycsóva és Hohohó (CC0)”.

### Task 6: Téli szökőkút

**Files:** Modify `src/props.js`, `src/ambient.js`, `src/audio.js`; Test `tests/winter.test.mjs`

- [ ] Teszt `"szökőkút: télen víz nélkül, feldíszítve"`: télen a `drawProps` színei közt nincs `0x5aaed0`/`0xbfe6f5`/`0xa9dbef`, van `ROOF_SNOW` és `BULBS` szín és masni-piros; nyáron a víz színei megvannak. `stepFountains` télen nem ad cseppet; a galambok télen nem rajzolódnak.
- [ ] FAIL; implementálás: `fountain` ágazik `winterOn()`-ra (havas medencelap, égősor a peremen és az oszlopon `lit()`-tel, fenyőcsokor + masni a tetején); `stepFountains` és a szökőkút hangereje télen 0; a galambrajz télen kimarad.
- [ ] Zöld; commit: „Téli szökőkút: víz nélkül, díszítve”.

### Task 7: Részletes karácsonyfa „one” csúccsal

**Files:** Modify `src/props.js`, `src/badge.js` (érmerajz exportja helyzetre/méretre); Test `tests/winter.test.mjs`, `tests/badge.test.mjs`

**Interfaces:** `drawCoin(x, y, z, scale, time)` a badge.js-ben (a `drawBadges` is ezt hívja).

- [ ] Teszt: a fa rajza ≥ 2× annyi kocka, mint eddig (mért szám rögzítve), van gömbdísz- és fényfüzér-szín, nincs többé `0xffd54a` csillag a csúcson; a csúcson (z ≈ 1,05–1,2) a `drawCoin` hívódik (testHooks vagy kémkedő hívásszámláló). `drawBadges` kimenete változatlan.
- [ ] FAIL; implementálás: 7 ágszint lépcsős, szintenként 8 irányba kinyúló ágvégekkel, havas peremmel; gömbök; spirális fényfüzér (≈ 40 izzó, este villódzik); csúcson érme.
- [ ] Zöld; commit: „Részletes karácsonyfa one érmével”.

### Task 8: Dokumentáció és ellenőrzés

- [ ] H súgó/útmutató szövegei érintettek-e (egér, térkép), docs/JATEK.md: téli elemek, térkép-jelmagyarázat; commit.
- [ ] `npm test`, `npm run build`, előnézeti lap bezárása után `npm run test:browser`.
- [ ] Kézi próba http://localhost:5173 (téma: Mindig karácsony; `G.sleighStart` kényszerítés; este óra-felülírás), képek: alsó sáv egérikon, térkép, KP, szökőkút, fa, szán, hullócsillag.
