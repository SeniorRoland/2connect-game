# Karácsonyi téma – terv

## Cél és miért

Decemberben a 2Connect települése karácsonyi kinézetet kap. Ez szezonális hangulat a kiadott játékban; a hálózatépítés, a pontozás és az irányítás változatlan.

## Döntések (a felhasználóval egyeztetve)

- **Mikor:** alapból a helyi dátum szerint decemberben (dec. 1–31), a `clockNow()`-ból, így a `G.clockOverride` és a Node-teszt is irányítja. A Menüben (O) a hangerő alatt egy „Téma: Automatikus / Mindig karácsony / Soha” választó van. Az értéket a böngésző külön kulcson (`2connect.tema`) őrzi, a field3 mentéstől függetlenül, így mentésmigráció nem kell.
- **Régi, sík pálya:** havas talaj és tető, varjak, lábnyomok, hóesés. Karácsonyfa és árus nincs, mert nincs főtér.
- **Hóesés:** időnként, enyhén. Havazó és szünetelő időszakok váltakoznak, a pelyhek száma a minőségi szinthez igazodik.
- **Megoldás:** a meglévő kockás rajzolással (`cube`/`modelAt`). Mellékhatás nélküli új modul: src/winter.js.

## Megközelítések

1. **Kockás rajzolás (választott).** A téma a meglévő rajzolókba épül be. Így működik a takaráskori áttetszőség, a talajmagasság (`G.lift`), a távolság szerinti kihagyás és a `testHooks.cube` alapú böngészőteszt.
2. **Külön Three.js InstancedMesh-ek a Petike-féle módon.** Közelebb állna a testvérprojekt kódjához, de megkerülné az áttetszőséget és a rajzhívás-teszteket, és kétféle rajzolás élne egymás mellett. Ezt elvetettük.

A „Petike a parkban” 5. részéből (C:\work\projects\petike-a-parkban\src\ep5) az ötleteket és a paramétereket vesszük át, a kódot nem: a prints5.js felváltott bal–jobb nyomait, amelyek a hó színébe fakulnak, a fauna5.js varjainak ugrálását és felrebbenését, a stall5.js forralt boros fazekát és kürtőskalácsát.

## Elemek

- **Téma (winter.js):** `isChristmas(date, mode)` tiszta függvény; `winterOn()` = `isChristmas(clockNow(), G.theme)`. A `G.theme` értéke `"auto" | "on" | "off"`. A beolvasás és a mentés a start.js `readResults` mintáját követi (kivételtűrő tár), a betöltés a setup-ban történik.
- **Havas talaj:** a `drawTerrain` és a sík pálya talajkockája egy `snowTint(szín)` leképezésen megy át. Csak a fű (`0x91c972`) és a peremvidék (`0x86bd66`) szín változik hóra (kékes fehér, enyhe árnyalással). Az út, a padka, a burkolt tér, a támfal és a hálózati elemek színe nem változik, így a hálózat jól látszik. Télen a fűcsomók nem rajzolódnak.
- **Havas tetők:** egy `roofTint(szín)` segéd a tetőrajzoló helyeken (props.js, scenery.js, renderer.js): a tetőcserepek fehérek, a sávos váltakozás halványan megmarad. A KP központ narancs teteje marad, mert az hálózati jel.
- **Lábnyomok:** a szerelő gyalog és a járókelők a havas talajon (nem úton, padkán, burkolt téren, parkolóban, játszótéren) bizonyos lépéstávonként bal–jobb nyomot hagynak. A nyomok körpufferbe kerülnek (legfeljebb néhány száz), a hó színébe fakulnak, és `PRINT_LIFE` (≈ 60 s) után eltűnnek. A logika tiszta, a rajz lapos, árnyék nélküli kocka.
- **Varjak:** télen a galambok mellett kb. 14 varjú van szétszórva a havas területeken: az új településen a parkos részeken és a főtér környékén, a sík pályán a fű helyén. A varjú fekete, nagyobb, mint a galamb, és ugrálva csipeget. Ha a szerelő vagy az autó közelít, felrebben, és egy másik havas helyre száll. A mozgás az ambient.js madárlogikájára épül (`kind: "crow"`), a varjakat a téma váltása is újraépíti.
- **Főtér (csak az új településen):** egy karácsonyfa (lépcsős fenyő, színes égők, amelyek este világítanak, csúcsdísz) és két faházas árus. Az egyik bódéban forralt boros fazék van gőzzel, a másikban kürtőskalácsok nyárson. Mindkettőn piros–fehér előtető és felirat van („Forralt bor”, „Kürtőskalács”), az árus a pult mögött áll. A fa és a bódék szilárdak, de csak télen: a `solidBoxes()` télen kiegészül velük, a téma szerint külön gyorsítótárral. A helyük nem ér hálózati ponthoz, járdához, padhoz, szökőkúthoz vagy templomhoz, és nem zár el utat; ezt teszt ellenőrzi.
- **Hóesés:** a kamera körüli dobozban kis fehér kockák hullanak, imbolyogva (paraméterek a snow5.js-ből). A sűrűség a minőségi szinttől függ, a havazó és a szünetelő szakaszok váltakoznak.

## Célok és korlátok

- A játékmenet nem változik: a hálózati szabályok, a mentés és a pontozás ugyanaz.
- A téma kikapcsolva (`off`) a jelenlegi kinézetet adja, kockára pontosan.
- Mellékhatás csak a setup… függvényekben lehet; a winter.js Node-ból importálható.
- A meglévő, színt vagy rajzhívást ellenőrző tesztek decemberben is zöldek maradnak. Ahol kell, a téma `off`-ra van rögzítve.

## Nem célok

- Hangok (varjúkárogás, csengettyű).
- Fák havazása, utcai díszkivilágítás, árusítás vagy vásárlás mint játékfunkció, gyalogos árusinteraktivitás.

## Tesztek

- Node: `isChristmas` a hónap határain (nov. 30., dec. 1., dec. 31., jan. 1.) és a módokra; `snowTint`/`roofTint`; a lábnyomok keletkezése a havon, hiányuk az úton, eltűnésük `PRINT_LIFE` után; varjak csak télen, a felrebbenés; a fa és a bódék a főtéren, nem fednek át más szilárd tárgyat, és távol vannak a hálózati pontoktól; télen szilárdak, kikapcsolva nem; a téma beállításának beolvasása és mentése.
- Böngésző: télen fehér a talaj, és megjelennek a fa és a bódék kockái; `off` mellett nem.
- Kézi próba: friss játék a http://localhost:5173 címen, nappal és este, FPS-ben és izometrikusan.

## A megvalósítóra hagyott részletek

A pontos színek, a bódék és a fa koordinátái, a varjak helyei és a nyomok élettartama a fenti korlátokon belül.
