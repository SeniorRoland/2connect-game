# Átállás Vite-ra és ES-modulokra – tervdokumentum

Dátum: 2026-12-17 · Ág: `feature/vite-modulok` · Jóváhagyta: a felhasználó a beszélgetésben.

## Cél és indok

A 2Connect a petike-a-parkban projekthez hasonló felépítésre áll át: Vite fejlesztői szerver és build, ES-modulok, többfájlos `dist`. Így a játék a petikéhez hasonlóan bővülhet (modellek, képek, hangok), és a petike kódja (kamera, szereplők) később könnyen átvehető. Ez az első lépés; a kamera, a szereplők és az új település külön tervben követi.

## Célok

- `npm run dev`: Vite a `http://127.0.0.1:5173` címen (a host azonos a mostanival, így a `field3` mentés megmarad).
- `npm run build`: Vite build a `dist/` mappába, relatív útvonalakkal (`base: './'`), a Three.js külön fájlban.
- Three.js **0.187.0** (a petikével azonos verzió).
- A forrás ES-modulokból áll; a több modulból írt állapot egy közös objektumon él, ahogy a petikében a `G`.
- A szövegbe írt `onclick`/`onchange`/`ondrag…` kezelők helyett központi, delegált eseménykezelés (`data-action`).
- `start.bat` Windowsra, ahogy a petikében.
- A meglévő tesztek átállítva és zöldek; a régi mentés betöltése továbbra is működik.

## Nem cél

- Játékmenet, grafika, irányítás változtatása (a viselkedés azonos marad).
- GitHub Pages kiadás, PWA/offline gyorsítótár, érintéses vezérlés – később, külön döntéssel.
- A kamera, a szereplők és a település átalakítása – a következő tervek.

## Anti-cél

- Elveszik a játékos mentése (más host/port, megváltozott `field3` szerkezet).
- Az átállás után egy kattintás vagy húzás a kötéstálcában vagy az inventoriban csendben nem működik.

## Kényszerek

- A `field3` mentés szerkezete nem változik.
- A Three.js 0.160 → 0.187 váltás miatt ellenőrizni kell a fényerőt (fizikailag helyes fényegységek már 0.160-ban is alapértelmezettek), a `InstancedMesh` és a `Raycaster` használatát; vizuális eltérésnél a fények értékét kell hangolni, nem a játéklogikát.
- A böngészőteszt telepített Chrome-ot használ (playwright-core), letöltés nélkül.
- A CLAUDE.md eddigi „önálló offline HTML” és „ne válts modulmódra” szabályait ez a döntés felülírja; a CLAUDE.md, a README és a docs frissül.

## Megközelítések

1. **Teljes ES-modul felépítés közös állapotobjektummal (választott).** Minden `src` fájl modul, a függvények exportáltak; a több helyről írt változók (`g`, `me`, `van`, `mode`, `view`, `turn`, `keys` …) egy `S` állapotobjektumon élnek. A panelek gombjai `data-action` attribútumot kapnak, egy delegált kezelő hívja a regisztrált műveletet. – Előny: a petikével egyező minta, a kód átvehető. Hátrány: minden fájl érintett, a böngészőteszt hivatkozásait át kell írni.
2. **Vite, de a klasszikus szkriptek egymás után fűzve.** – Kevés munka, de nem modulos; a petike kódja nem illeszthető be. Elvetve.
3. **ES-modulok, minden név `window`-ra téve.** – Gyors, de megtartja a globális névteret, így a modulosítás értelme elvész. Elvetve.

## A felhasználó döntései

- A petike felépítése szerint, többfájlos megoldás, az átállás az első lépés.
- Three.js ugyanaz a verzió, mint a petikében (0.187.0).
- Kiadási oldal (Pages, PWA) most nem.

## A megvalósítóra bízva

- A modulok pontos határai (a mostani fájlonkénti felosztás megtartása az alap).
- Az állapotobjektum neve és mezői; a tesztekhez a petikéhez hasonló `window.__game` hibakereső fogantyú.
- A böngészőteszt átírásának módja (pl. segédfüggvény, amely az `evaluate` kódját a `__game` környezetében futtatja).
