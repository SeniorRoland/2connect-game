# Rejtett kód (GTMR2026) – rövid terv

**Cél:** a `GTMR2026` begépelésére a teljes pálya elkészül a referenciaterv szerint. A felhasználó kérése; rejtett, ezért a súgóban, az Útmutatóban, az O menüben és a JATEK.md-ben nem szerepel.

## A felhasználó döntései

- A kóddal befejezett játék nem kerül az eredménytáblába.
- A meglévő hálózat lebomlik, és pontosan a terv épül meg (költség: 100%).
- Azonnal elkészül, humoros üzenettel, majd a szokásos győzelmi panellel.

## Megközelítések

1. **Helyben átépítés a tervezővel (ezt választottuk):** a `buildPlan` magja `applyPlan` néven a meglévő pontobjektumokat módosítja.
2. A `G.g` cseréje a megépített másolatra: a máshol tárolt hivatkozások (például `G.near`) elszakadnának.
3. A játékos lépéseinek lejátszása: lassú és törékeny.

## Működés

- `src/cheat.js`: külön `keydown` figyelő, a keyboard.js változatlan. A módosító gombok nem számítanak, más vezérlőgomb, illetve Ctrl/Alt/Meta kombináció újrakezdi a sorozatot. Szövegmezőben és nyomva tartás ismétlésénél nem figyel, a kezdőképernyőn törli a sorozatot.
- Lezárás: gyorsmenü, panel, térkép, félbehagyott kábel, kézben tartott eszköz és tervréteg.
- Anyagmérleg: a régi hálózat anyaga a raktérbe kerül, a terv anyaga a raktérből, majd az inventoriból fogy. Ha egy régi mentésben nincs elég, nulláig fogy.
- Ha minden ház aktív, nem épít és nem jutalmaz.
- Eredménytábla: a meglévő `g.recorded` jelzés áll be a győzelem előtt, a field3 szerkezete nem változik.
