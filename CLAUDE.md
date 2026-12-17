# 2Connect – útmutató Claude Code számára

Magyarul kommunikálj. A felület, súgó és dokumentáció magyar. A kódban tartsd meg a rövid angol függvényneveket és a meglévő magyar távközlési fogalmakat. A felhasználó kérése szerinti funkciót módosítsd, a fejlesztési ötleteket önmagukban ne kezeld megrendelésként.

## Munka indításakor

1. Olvasd el a README.md és a docs/ARCHITEKTURA.md fájlt. Funkcionális változás előtt olvasd el a docs/JATEK.md megfelelő részét. A tesztmátrix a docs/FEJLESZTES.md-ben van.
2. Ha Git-munkapéldányban dolgozol, nézd meg a git status --short eredményét. Őrizd meg a felhasználó változtatásait. A ZIP nem tartalmaz Git-előzményt.
3. Ellenőrizd a Node-verziót. Hiányzó függőségeknél npm ci, Windowson szükség esetén npm.cmd ci. Futtasd az npm test parancsot a kiindulási állapothoz.
4. A src/index.html határozza meg a betöltési sorrendet. A játék klasszikus böngészőszkripteket használ, közös globális névtérrel. A scripts és tests fájlok Node ESM modulok. Ne tedd át egyetlen böngészőfájlt önmagában modulmódba. A generált onclick kezelők név szerint hívnak globális függvényeket.
5. A src fájlokat módosítsd. A dist/index.html generált, a node_modules harmadik fél kódja. Új kliensfájlt a sablonban is vegyél fel. Függőségváltáskor frissítsd a package-lock.json-t.

## Megőrzendő működés

- Egy önálló offline HTML legyen előállítható. Az alapjáték nem igényel háttérszolgáltatást, CDN-t, API-kulcsot vagy bejelentkezést.
- FPS-ben gyalog A/D oldalazás, autóban kormányzás. Esc oldja a rögzítést. Az előnézetben tiltott Pointer Lock esetén a kis körös vezérlés és a nyilak maradjanak használhatók. A böngésző korlátozásait tartsd tiszteletben.
- Izometrikus indulás, 90 fokos forgatás, takaráskor áttetszőség, ritka gyalogos- és állatforgalom. TPS nincs.
- A kábel kiépítése, a doboz felszerelése és az optikai folytonosság három külön művelet. Csak a megfelelő szálon érkező jel aktivál házat. Az osztó bemenet és az osztó kimenetek iránya lényeges.
- A field3 mentés szerkezetének változtatásakor készíts visszafelé kompatibilis betöltést és régi mintával regressziós tesztet. Ne használj éles játékosmentést új játék tesztelésére.
- Az innerHTML és a szöveges eseménykezelők miatt új, felhasználótól származó adatokat DOM API-val, textContenttel jeleníts meg.

## Átadás előtt

Futtasd az npm test, npm run build és lehetőség szerint npm run test:browser parancsokat. Böngészőteszthez telepített Chrome vagy CHROME_PATH kell. Vizuális és irányítási változtatáskor a kézi próbákat is végezd el. Új hálózati szabályhoz írj pozitív és elutasított esetet. Frissítsd a H menüt, a HUD-ot és a kézikönyvet, ha változott az irányítás. Összegzésben sorold fel a módosított viselkedést, a ténylegesen lefuttatott teszteket és az ellenőrizetlen részeket.
