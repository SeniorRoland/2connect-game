# Fejlesztői kézikönyv

## Futtatási modell

A Node.js oldalon a scripts/serve.mjs kizárólag helyi HTTP-kiszolgáló. A / és /index.html útvonalakon a scripts/build.mjs bundle() eredményét adja. A build() ugyanezt írja a dist könyvtárba. A sablonban lévő helyi JS-hivatkozásokat a csomagoló sorrendben beágyazza, a Three.js UMD verzióját az npm-csomagból olvassa. A JS szintaxisát a node:vm Script ellenőrzi. Az új képek, hangok és egyéb fájlok beágyazására nincs automatikus szabály. A fejlesztői kiszolgáló nem üzemi szerver. Statikus tárhelyen a dist/index.html önmagában elegendő.

## Forrástérkép betöltési sorrendben

| src fájl | Felelősség és belépési pont |
|---|---|
| index.html, style.css | WebGL world vászon, 2D hud, fejléc, súgó, lábléc, aside panel |
| state.js | DOM-referenciák, kábeltípusok, osztóméretek, közös állapot |
| town.js | fresh(count), pálya és indulókészlet |
| network.js | node, incoming, out, fib, trace – hálózati lekérdezések |
| runtime.js | Three.js inicializálás, init, save, hide, say, kamera és mozgásállapot |
| scenery.js | garden, cottage, modelAt – helyi koordinátás voxelmodellek |
| population.js | clearPath, walk, life – szereplők és mozgás |
| movement.js | isoView, isoHeading – képernyőhöz igazított izometrikus gyalogos irány |
| vehicle-physics.js | sebesség, kormányelfordulás és fordulás integrálása |
| vehicle.js | autómodell, ablakok, kerekek, ajtók, raktér és utastér |
| renderer.js | cube, tag, scene, takarás, szerelő, autó és kábelek |
| map.js | color, map – felülnézeti 2D állapotkép |
| equipment.js | panel, inventory, take, act, inspect, repair, cut |
| tray.js | tray, install, port, SVG-kötésvonalak és húzás |
| menu.js | menu, fault, új játék |
| keyboard.js | Billentyűesemények, nézet- és járműváltás |
| pointer.js | capture, release, fallback, guide és egérmozgás |
| loop.js | frame(time), ütközés, közelség, HUD és következő képkocka |
| bootstrap.js | Mentés visszaállítása, időzítő, főciklus indítása |

A fájlok közös globális lexikális környezetben futnak. A függvények később deklarált neveket is használhatnak a tényleges meghíváskor. A var, let és const névütközésekre figyelni kell. Az inline eseménykezelőket tiltó CSP mellett a panelgombok nem működnek. Three.js frissítésnél ellenőrizd a build/three.min.js meglétét, a THREE globális nevet és az InstancedMesh API-t.

## Világ és játékállapot

A fresh enyhén kanyargó, eltérő irányú utakból és T-elágazásokból álló utcahálót generál. Az aszfalt félszélessége 0,50, a járda külső széle 0,71. Az útszakaszok pontjai a `g.roads` mezőben tárolódnak, a térkép és a gyalogosok is ezeket követik. A régi, útgeometria nélküli mentések megtartják egyenes utcáikat. A kilenc oszlop az út szélén áll, a központ (−5,0). A még korábbi, azonosítóit és kábeleit megőrző települést az upgradeTown egyszer áthelyezi; az esetleg épületbe került játékost és autót betöltéskor biztonságos közeli helyre helyezi. A fák a járdát, az épületeket és a bejáratokat elkerülve kerülnek a házak köré; régi mentésben az ültetés egyszeri, a `g.treeLayout` jelzi. Az aknák, telkek, házszínek és a település neve véletlenszerűek. Legalább egy akna van. A generátor Math.random alapú, reprodukáláshoz ments állapotot. Új profilban nyolc ház indul.

- g.town a név, g.nodes a pontok, g.edges az irányított szakaszok, g.serial az utoljára kiosztott kábelsorszám. A g.trees elemei [x,y,méret] hármasok.
- Pontmezők: id, t, x, y, roof, box (telepített doboz), sp (osztók kimenetszáma sorrendben), links (párok). Házaknál apartments a lakásszám, houseSize a családi ház méretaránya; hiányuk régi mentésben egy lakást jelent. Új társasházaknál a 4, 6 vagy 8 lakás szintenként két lakással jelenik meg; a szintek száma a lakásszámból következik, a korábbi lakásszám változatlan. K, O, A, H típusok. Az osztó sorszáma a tömbindex plusz egy, ezért későbbi törlésnél az azonosítók megőrzése külön feladat.
- Egy él például `{"id":1,"a":"K","b":"O2","k":2,"bad":false}`. Az a a forrás, b a cél, k a types tömb nullától induló indexe. A hiányzó bad hibátlan állapotot jelent.
- Kábelek sorrendben 1×1, 1×4, 2×6, 4×6. A g.stock az autó kábelkészlete, a g.boxes kötődobozt számol, g.split és g.splitFBT a PLC és FBT osztókat tárolja 2, 4, 8 kimenet szerint. A g.carried.cables, boxes és splitters az inventoriban lévő darabszámokat tartalmazza; a kiválasztott eszköz is ebbe számít a felhasználásáig. A régi g.bag és kézben tartott tárgy egyszer, a betöltéskor kerül át. A régi telepített doboz típusa kötődoboz, a típus nélküli osztó PLC-ként tér vissza az inventoriba. Egy kábelszakasz egy egység. A g.repairs a javítások száma.
- me a játékos pozíciója, van az autó x,y,a értéke, angle radiánban mért irány, pitch függőleges nézetszög, ride a vezetés. hand az üres szöveg vagy a tartott tárgy megnevezése, start az első rögzítés pontja vagy null. A Doboz szövegnek logikai szerepe is van.
- view értékei play, map, bag, node, tray, menu. A mode 1 FPS vagy 2 izometrikus. A near a legközelebbi pont 0,77 egységen belül, sel a vizsgált pont azonosítója, chosen a kiválasztott szál. Az autó elérési sugara 0,88.

## Optikai logika

Az act ellenőrzi a kézben tartott eszközt és a közeli pontot. A központból oszlopra, oszlopról oszlopra, aknába vagy házba, aknából oszlopra, másik aknába vagy házba lehet építeni. Házból nem indulhat szakasz. A központon kívül induláshoz fizikai betáp kell. A célra nem érkezhet már másik kábel. Ez az építési sorrend fa topológiát tart fenn. A passzív doboz a kötéshez szükséges. A `cancelCable` megszakítja és menti az első rögzítés törlését a kábel elhasználása nélkül.

A fib az él mindkét végén ugyanazt a szálazonosítót használja. Nullától számolt j pozíciónál P = floor(j / pászmánkénti szálszám) + 1, Sz = j maradéka + 1. Egy O2-n lévő 1:2 osztás mintája:

```json
{
  "box": true,
  "sp": [2],
  "links": [
    ["C1·P2·Sz1", "D1"],
    ["D1·1", "C2·P1·Sz1"],
    ["D1·2", "C3·P1·Sz1"]
  ]
}
```

A D1 az adott doboz saját bemenete. A D1·1 az első kimenete. A D azonosítók más dobozban újra előfordulhatnak. A trace a központ összes induló szálát munkalistába teszi, a már feldolgozott elemeket a live halmazban tartja. Az active a jelet fogadó pontok azonosítóit tartalmazza. Szakadáskor a forrásoldalon lehet jel, a fogadó pont nem kapja meg. A ház csak a lakásszámnak megfelelő számú külön működő bejövő szállal aktív; az építés ennél kisebb kapacitású bekötőkábelt elutasít. Módosítás után trace() és save() szükséges. A megjelenítés a halmazokból olvas.

A signalKey a helyi D kimenetek elé a pont azonosítóját teszi (például O2/D1·1). A live és a kötéstálca ezt a kulcsot használja, a mentésben a helyi D1·1 marad. A C szálazonosító mindkét végén közös. Két osztószint kaszkádolható. Csillapítás, teljesítménymérleg és optikai távolságmérés nincs.

A trace a jel előzményeit is rögzíti, és a teljes jelterjedés után az aktív házakig vezető tényleges szálutakból számolja az egyszeri XP-t. Az egy úton szereplő kábel, doboz és osztó költségét az azokat aktuálisan használó aktív házak között osztja meg. A pontos súlyok a játékos kézikönyvben szerepelnek. A `g.progress` tárolja az összpontszámot és a már jutalmazott házak azonosítóját. Régi mentésnél az első teljes trace a meglévő aktív házakat pont nélkül jelöli jutalmazottnak. Hibajavításkor, bontáskor és ismételt trace híváskor nincs újabb pont.

## Kép, vezérlés, idő

A frame requestAnimationFrame ciklusban fut. Az időlépés maximum 0,05 másodperc. Alapsebesség gyalog 0,95, az autó előre legfeljebb 1,35, hátra 0,65 világegység/másodpercre gyorsul. Az autó egyszerű kerékpármodellje gyorsulást, fékezést, gördülési ellenállást és sebességfüggő fordulást használ; a sebesség nem része a mentésnek. Az átlós gyalogos mozgás normalizált. Izometrikus nézetben a gyalogos mozgás a kamerához igazodik: az isoHeading a W/A/S/D bemenetből és a turn negyedfordulatból adja a haladási irányt, ezt kapja az angle, így a szerelő a haladás irányába néz. Bemenet nélkül az angle változatlan. A játék (x,y,h) koordinátái Three.js-ben (x,−y,h) értékek. A kamera felfelé mutató tengelye Z. Az izometrikus forgatás negyedfordulatokkal változik. A PerspectiveCamera gyalogos FPS-t és belső járműnézetet ad.

Az autó külön Three.js-csoport: a hátsó ajtó állapota és a kerekek animációja ideiglenes, nem része a mentésnek. A kerekek megtett út alapján fordulnak, az első kerekek a kormányzás irányát követik. A raktér csak gyalog, a jármű mögött, nyitott hátsó ajtónál használható; beszálláskor az ajtó bezárul.

A füvek determinisztikus, a pályához gyorsítótárazott díszítőelemek, nem változtatják a mentést. Az utakat, járdákat, házakat és bejárataikat elkerülik; csak a játékos közelében rajzolódnak ki. A fák részletes voxel-lombja a korábbi biztonsági befoglalón belül marad.

FPS-ben a három raktári tároló célzása a kamera középsugarával történik, E-vel a kiválasztott kategória nyílik meg. Izometrikus nézetben B a teljes raktárpanelt adja. Az üres tároló is célozható a felszerelés visszatételéhez.

A kockák közös geometrián, példányosítva rajzolódnak ki. Az alap és áttetsző keret egyenként 16 000 példány. A blocks becsléssel választja ki a takaró objektumokat. A mask mélységet ír, a ghost 22 százalékos fedettséggel rajzol. A kábelek vékony, egymásba érő, irányított szakaszokból állnak, enyhe belógással. A drawCable az oszlop–akna kapcsolatnál az akna felőli oszlopoldalon levezetést, majd a terep alatt vezetéket rajzol; az akna–akna kábel teljesen föld alatt halad. A föld alatti nyomvonal a térképen látható. A kézben lévő ideiglenes kábel továbbra is légkábeles előnézet. A drawPit az akna fedelére lapos türkiz keresztet rajzol, ha ott kötődoboz van; az akna–akna kábelek irányát a fedél szélén külön sárga jelölések mutatják. Az oszlopra szerelt doboz továbbra is térbeli. Bővítéskor figyeld a cursor és ghostCount értékét. A játékos ütközése egyszerűsített, a fák és oszlopok nem minden esetben szilárdak. Az autó és az NPC ütközése az autó irányát követő téglalapot használ; a már túl közeli szereplőtől el lehet távolodni. A hat földi szereplő a járdák mentén halad, akadálynál visszafordul. A három madár dekoráció.

A capture közvetlen felhasználói eseményben kéri a Pointer Lockot. Sikertelenség vagy időtúllépés esetén a soft mód a kattintási ponttól mért eltérést forgási sebességgé alakítja. A keret engedélyeit kliensoldalról nem lehet felülírni. Menü, térkép, fókuszvesztés és Esc esetén a rögzítés megszűnik.

## Mentési szerződés

A localStorage field3 kulcs JSON objektuma a g, me, van, angle, hand, start, mode mezőket tartalmazza. A mentés műveleteknél és két másodpercenként történik. Újratöltéskor a nézet mindig izometrikus, a játékos gyalogos. Az NPC-k, panelek, egérállapot és a jelhalmazok nem mentődnek. Hibás betöltéskor új pálya indulhat és felülírhatja az előző mentést. Az íráshibát a jelenlegi kód nem jelzi.

Átvitelhez a régi futó oldal fejlesztői eszközeiben az Application / Local Storage alatt másold ki a field3 teljes értékét. Az új oldalon először mentsd el az ottani értéket. A régi értéket csak saját, megbízható mentésből használd. A kétmásodperces automatikus írás miatt a csere és újratöltés egy lépésben végezhető a céloldal konzolján:

```js
const raw = prompt("Saját field3 JSON");
if (raw) {
  const data = JSON.parse(raw);
  if (!Array.isArray(data.g?.nodes) || !Array.isArray(data.g?.edges) || !data.me || !data.van) throw Error("Hiányos mentés");
  localStorage.setItem("field3", raw);
  location.reload();
}
```

Ez alapvető szerkezeti ellenőrzés. Teljes sémaellenőrzés és verziózott migráció még nincs. A fájlként megnyitott oldal tárhelye böngészőfüggő.
