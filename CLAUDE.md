# 2Connect – útmutató Claude Code számára

Magyarul kommunikálj. A felület, súgó és dokumentáció magyar. A kódban tartsd meg a rövid angol függvényneveket és a meglévő magyar távközlési fogalmakat. A felhasználó kérése szerinti funkciót módosítsd, a fejlesztési ötleteket önmagukban ne kezeld megrendelésként.

## Munka indításakor

1. Olvasd el a README.md és a docs/ARCHITEKTURA.md fájlt. Funkcionális változás előtt olvasd el a docs/JATEK.md megfelelő részét. A tesztmátrix a docs/FEJLESZTES.md-ben van.
2. Nézd meg a git status --short eredményét, és őrizd meg a felhasználó változtatásait. Minden fejlesztés új feature ágon indul (`feature/<rövid-név>`); a `develop`-ba olvasztás és a push csak a felhasználó kérésére történik.
3. Ellenőrizd a Node-verziót (legalább 22.12, a Vite 8 miatt). Hiányzó függőségeknél npm ci, Windowson szükség esetén npm.cmd ci. Futtasd az npm test parancsot a kiindulási állapothoz.
4. A játék Vite-tal futó ES-modulokból áll; a belépési pont a gyökérbeli index.html-ből betöltött src/main.js. A több modulból írt állapot a `G` objektumon él (src/state.js), egy importált változót a fogadó modul nem írhat felül. Mellékhatás (eseménykezelő, képkocka-ciklus, WebGL-renderer) csak a main.js-ből hívott `setup…`/`startRenderer` függvényekben legyen, így a logikai modulok Node-tesztből is importálhatók. A panelgombok `btn(felirat, művelet, ...argumentumok)` alakban `data-action` attribútumot kapnak; az új műveletet az src/actions.js `actions` térképébe vedd fel. Szöveges onclick kezelőt ne írj.
5. A src fájlokat módosítsd. A dist/ generált, a node_modules harmadik fél kódja. Új modult importtal kösd be (a main.js `window.__game` hibakereső fogantyújába is). Függőségváltáskor frissítsd a package-lock.json-t. A Three.js verziója a petike-a-parkban projekttel egyezik (0.187.0).

## Megőrzendő működés

- Az npm run build többfájlos, relatív hivatkozású dist/ mappát készít, amely bármely statikus kiszolgálóról fut. Az alapjáték nem igényel háttérszolgáltatást, CDN-t, API-kulcsot vagy bejelentkezést.
- A fejlesztői szerver címe 127.0.0.1:5173 marad: a böngésző a mentést (localStorage field3) címenként tárolja.
- FPS-ben gyalog A/D oldalazás, autóban kormányzás. Esc oldja a rögzítést. Körös (soft) tartalék vezérlés nincs; tiltott Pointer Lock esetén (például az előnézetben) a nyilak maradjanak használhatók, a Chrome várakozási idejébe eső kérés pedig a várakozás végén ismétlődjön. A böngésző korlátozásait tartsd tiszteletben.
- FPS indulás (V-vel izometrikus); FPS-ben a panel vagy térkép kattintásos bezárása után a rögzítés magától visszaáll. Izometrikusan 90 fokos forgatás (áttűnéssel; középső gombbal szabad forgatás, bal gombos húzással körülnézés, görgő és + / − / 0 nagyítás, a kamera finoman követ), takaráskor áttetszőség, ritka gyalogos- és állatforgalom. TPS nincs.
- A szerelő és a járókelők a tools/model-pipeline/figures.py által generált GLB-modellek (public/models/); a GLB-t ne szerkeszd kézzel. Betöltés közben nincs szereplő (a régi figura nem villanhat fel), betöltési hibánál a kockás figurák maradnak.
- A kábel kiépítése, a doboz felszerelése és az optikai folytonosság három külön művelet. Csak a megfelelő szálon érkező jel aktivál házat. Az osztó bemenet és az osztó kimenetek iránya lényeges.
- A field3 mentés szerkezetének változtatásakor készíts visszafelé kompatibilis betöltést és régi mintával regressziós tesztet. Ne használj éles játékosmentést új játék tesztelésére.
- Az innerHTML-alapú panelek miatt új, felhasználótól származó adatokat DOM API-val, textContenttel jeleníts meg.

## Átadás előtt

Futtasd az npm test, npm run build és lehetőség szerint npm run test:browser parancsokat. Böngészőteszthez telepített Chrome vagy CHROME_PATH kell. Vizuális és irányítási változtatáskor a kézi próbákat is végezd el. Új hálózati szabályhoz írj pozitív és elutasított esetet. Frissítsd a H menüt, a HUD-ot és a kézikönyvet, ha változott az irányítás. Összegzésben sorold fel a módosított viselkedést, a ténylegesen lefuttatott teszteket és az ellenőrizetlen részeket.
