# Fejlesztői kézikönyv

## Futtatási modell

A projekt Vite 8-cal fut és épül (vite.config.js), a petike-a-parkban projekttel azonos felépítésben. A gyökérbeli index.html a DOM-vázat adja, és egyetlen modulszkriptként a src/main.js-t tölti be. Az `npm run dev` a http://127.0.0.1:5173 címen szolgál ki (`strictPort`, mert a mentés címhez kötött), mentéskor frissít. Az `npm run build` a dist/ mappába relatív hivatkozású (`base: './'`), többfájlos kimenetet ír; a Three.js (`three` 0.187.0, npm-csomagból importálva) külön darabba kerül (`codeSplitting`), így kiadások között gyorsítótárban marad. A dist/ bármely statikus kiszolgálóról és almappából fut; fájlként (file://) a böngésző nem tölti be a modulokat. Képek, hangok, modellek a Vite szabályai szerint importtal vagy egy public/ mappából adhatók hozzá.

## Forrástérkép betöltési sorrendben

| src fájl | Felelősség és belépési pont |
|---|---|
| ../index.html, style.css | WebGL world vászon, 2D hud, fejléc, súgó (helyzethez illő billentyűlista), lábléc (csak a végrehajtható funkciók, üresen rejtett), aside panel; a style.css-t a main.js importálja |
| state.js | `G` közös állapot, DOM-referenciák, kábeltípusok, osztóméretek |
| layout.js | `LAYOUT`: az új település statikus alaprajza (szintek, utak, rámpák, lépcsők, telkek, díszletek, kezdőhely), `LEVEL_H`, `MAP_HALF`, `lotSize` |
| terrain.js | `groundH`, `levelAt`, `rampAt`, `wallSegments`, `canMove`: terepmagasság és a szintek közti átjárhatóság (régi geometrián sík, 0) |
| town.js | `fresh(count)` (új, townGeometry 3), `freshClassic(count)` (régi), `mix`, `stockFor`, `applyGeometry` és a mentés frissítése |
| props.js | terasz, támfal, rámpa, lépcső, út, épületek (családi, társas-, panelház), díszletek rajza; `FAR` és a kamera körüli kiválogatás |
| network.js | node, incoming, out, fib, trace – hálózati lekérdezések |
| runtime.js | Three.js inicializálás, init, save, hide, say, kamera és mozgásállapot |
| scenery.js | garden, cottage, modelAt – helyi koordinátás voxelmodellek |
| population.js | clearPath, walk, life – szereplők és mozgás |
| movement.js | isoView, isoHeading, turnToward – képernyőhöz igazított izometrikus gyalogos irány, finom befordulás |
| camera.js | izometrikus kamera: követés, forgatás, körülnézés, nagyítás |
| rig.js | rigFromSkinned, resetPose, animWalk – csontvázas (Mixamo-nevű) figurák mozgatása, a petike-a-parkban rigs.js-éből |
| characters.js | setupCharacters, updateCharacters – a figurák betöltése, illesztése a világba, séta, guggolás, rejtés |
| vehicle-physics.js | sebesség, kormányelfordulás és fordulás integrálása |
| vehicle.js | autómodell, ablakok, kerekek, ajtók, raktér és utastér |
| renderer.js | cube, tag, scene, takarás, szerelő, autó és kábelek |
| cars.js | a parkoló és közlekedő autók térbeli teste (Three.js dobozok és henger kerekek), elhelyezés a carPose szerint (magasság, bólintás); az első rajzoláskor épül |
| ambient.js | élet a településen: közlekedő autók (átmenő utak, jobb sáv, fékezés), galambok a szökőkútnál, szökőkútvíz; lépés és rajz, a hangokat G.soundEvents eseményként adja át |
| audio.js | WebAudio-val szintetizált hangok (madár, szökőkút, motorok, léptek, szárnycsapás), némítás (N) és hangerő (2connect.hang); az első felhasználói mozdulatnál indul |
| van.js | a szerelőautó mérete (VAN_SCALE) és a hozzá kötött szabályok: beszállás, kiszállás, hátsó ajtó, ütközés, nézőpont |
| ids.js | azonosítók (kábel K, osztó S, passzív berendezés P, központ KP) és a régi field3 mentés átalakítása betöltéskor |
| traydraw.js | a szálkötés-tálca rajzsegédei: szál- és pászmaszínek, spline, a kötés végpontjai |
| tray3dlayout.js | a 3D tálca kirendezése mellékhatás nélkül: köpeny, pászmacsövek, szálvégek legyezője, osztók portjai szintenként, kötések vezérlőpontjai (trayLayout, layoutBounds) |
| tray3d.js | a 3D tálca Three.js jelenete saját kis WebGL-vásznon a panelben: kiemelés, kattintás Raycasterrel (szálvég, port, kötés), korlátozott forgatás és nagyítás, felszabadítás (mountTray3d, webglAvailable) |
| drop.js | akna–ház bekötés falpontja és az akna irányjelei (mellékhatás nélküli geometria) |
| slots.js | grafikus inventori: tárgytípusonkénti slotok (azonosító, típus, darabszám) és a tárgyak SVG-rajza |
| help.js | súgó (petike mintájára): helyzethez illő billentyűlista, H kapcsolja |
| sky.js | napárnyék (az árnyékkeret a fókuszt követi), sodródó felhők |
| quality.js | grafikai minőségi szint, ?quality= felülírás, lassú gépen visszaváltás |
| layers.js | Three.js-rétegek (2: csak az árnyéktérkép rajzolja) |
| map.js | color, map – felülnézeti 2D állapotkép |
| equipment.js | panel, inventory, take, act, inspect, repair, cut |
| tray.js | tray, install, port, SVG-kötésvonalak és húzás; 2D/3D nézetváltó (trayView, localStorage 2connect.talca), a 3D nézet bekötése és felszabadítása |
| menu.js | menu, fault, új játék |
| keyboard.js | Billentyűesemények, nézet- és járműváltás |
| pointer.js | capture, release, fallback, guide és egérmozgás |
| loop.js | frame(time), ütközés, közelség, HUD és következő képkocka |
| actions.js | `actions` térkép és `setupActions(root)`: a panelek `data-action`/`data-change` gombjai, kötéstálca húzás |
| scene3d.js | `startRenderer()`: a WebGL-renderer létrehozása indításkor |
| main.js | Belépési pont: renderer, mentés visszaállítása, setup függvények, időzítő, főciklus, `window.__game` |

Minden src fájl ES-modul, a függvények és állandók exportáltak, a hivatkozások importtal mennek. A több modulból is írt változók (`g`, `me`, `van`, `mode`, `view`, `turn`, `keys`, `hand`, `start` …) a `G` objektum mezői, mert egy importált változót a fogadó modul nem írhat felül. A modulok betöltéskor csak Three.js-objektumokat és DOM-referenciákat hoznak létre; eseménykezelőt, képkocka-ciklust és WebGL-renderert a main.js indít (`startRenderer`, `setupActions`, `setupKeyboard`, `setupPointer`, `setupLoop`). Így a logikai modulok Node-tesztből, DOM-helyettesítővel importálhatók. A panelek gombjait a `btn(felirat, művelet, ...argumentumok)` `data-action` attribútummal írja, a delegált kezelő az `actions` térképből hívja; szöveges onclick nincs. A `window.__game` a `G`-t, a `THREE`-t és minden modul exportját tartalmazza hibakereséshez és a böngészőteszthez; a renderer `testHooks` objektumán át a teszt a rajzolási hívásokat elkaphatja.

## Világ és játékállapot

Az új játék települése (`townGeometry: 3`) az src/layout.js statikus alaprajzából épül: három terasz (0 / 0,54 / 1,08 magasan), rámpák és lépcsők, 29 telek (családi ház, társasház, panelház), közülük legfeljebb 20 előfizető és díszletek. A `fresh` a telkekből választ előfizetőket (`mix`: 6 házanként egy panelház), a többi telek díszletként marad. Az útfélszélességek (`roadHalf` 0,55, `shoulderHalf` 0,91, `mapHalf` 14,8; a pálya széle `MAP_HALF` = 15) élő kötések: új településen az újak, régin a régi értékek (`applyGeometry`). A terepet a terrain.js adja: `groundH(x, y)` abszolút magasság, `canMove` a szintváltás szabálya (rámpán és lépcsőn át szabad, támfalon át nem; az autó lépcsőn sem), `sameGround` a beszállásé (azonos szint, rámpán legfeljebb 0,2 különbség). A loop.js `moveTo` lépése a `terrainAllows`-szal az autó elejét és hátulját (±0,4) a képkocka eleji irány szerint veti össze az újjal, így helyben fordulva sem kerül szonda a falon túlra; tiltott fordulásnál az irány visszaáll. A `reach` más szinten álló épületet nem ér el. FPS-ben az új településen a csomópontfelirat a kirajzolt, `LABEL_FPS` (12) sugarú körön belüli pontoké. A rajzolás a `cube` primitív `G.lift` emelésével követi a terepet (a hívó állítja be, és nullára állítja vissza); a kábelek, szereplők (`placeFigure`), autó (dőlés) és kamera (`G.camH`) abszolút magasságot kapnak `groundH`-ból. A `townGeometry` 3-as mentést semmi nem migrálja; az 1-es (hiányzó) és 2-es a mai régi kódúton fut (sík talaj, régi rács, ±5,65-ös határ). Az új településen a rajzolás kiválogat: a `near`/`cullRadius` izometrikusan a nagyítással nő, FPS-ben a kis tárgyaknak 9, a nagyoknak (`FAR` = 30) nagy a sugara, a távoli kábel is kimarad; a régi településen minden kirajzolódik. A kockaszámot a böngészőteszt méri: a teljesen összekötött 20 házas településen, hosszú kábelláncokkal is 16 000 alatt marad (a rövid kábelszakaszok is kiválogatódnak).

A régi településről: a fresh enyhén kanyargó, eltérő irányú utakból és T-elágazásokból álló utcahálót generál. Az aszfalt félszélessége 0,50, a járda külső széle 0,71. Az útszakaszok pontjai a `g.roads` mezőben tárolódnak, a térkép és a gyalogosok is ezeket követik. A régi, útgeometria nélküli mentések megtartják egyenes utcáikat. A kilenc oszlop az út szélén áll, a központ (−5,0). A még korábbi, azonosítóit és kábeleit megőrző települést az upgradeTown egyszer áthelyezi; az esetleg épületbe került játékost és autót betöltéskor biztonságos közeli helyre helyezi. A fák a járdát, az épületeket és a bejáratokat elkerülve kerülnek a házak köré; régi mentésben az ültetés egyszeri, a `g.treeLayout` jelzi. Az aknák, telkek, házszínek és a település neve véletlenszerűek. Legalább egy akna van. A generátor Math.random alapú, reprodukáláshoz ments állapotot. Új profilban nyolc ház indul.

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

A frame requestAnimationFrame ciklusban fut. Az időlépés maximum 0,05 másodperc. Alapsebesség gyalog 0,4 (`WALK_SPEED`, a figurák léptékében kb. 2,2 m/s), az autó előre legfeljebb 1,35, hátra 0,65 világegység/másodpercre gyorsul. Az autó egyszerű kerékpármodellje gyorsulást, fékezést, gördülési ellenállást és sebességfüggő fordulást használ; a sebesség nem része a mentésnek. Az átlós gyalogos mozgás normalizált. Izometrikus nézetben a gyalogos mozgás a kamerához igazodik: az isoHeading a W/A/S/D bemenetből és a turn negyedfordulatból adja a haladási irányt, ezt kapja az angle, így a szerelő a haladás irányába néz. Bemenet nélkül az angle változatlan. A játék (x,y,h) koordinátái Three.js-ben (x,−y,h) értékek. A kamera felfelé mutató tengelye Z. Az izometrikus forgatás negyedfordulatokkal változik. A PerspectiveCamera gyalogos FPS-t és belső járműnézetet ad.

Az autó külön Three.js-csoport: a hátsó ajtó állapota és a kerekek animációja ideiglenes, nem része a mentésnek. A kerekek megtett út alapján fordulnak, az első kerekek a kormányzás irányát követik. A raktér csak gyalog, a jármű mögött, nyitott hátsó ajtónál használható; beszálláskor az ajtó bezárul.

A füvek determinisztikus, a pályához gyorsítótárazott díszítőelemek, nem változtatják a mentést. Az utakat, járdákat, házakat és bejárataikat elkerülik; csak a játékos közelében rajzolódnak ki. A fák részletes voxel-lombja a korábbi biztonsági befoglalón belül marad.

FPS-ben a három raktári tároló célzása a kamera középsugarával történik, E-vel a kiválasztott kategória nyílik meg. Izometrikus nézetben B a teljes raktárpanelt adja. Az üres tároló is célozható a felszerelés visszatételéhez.

A szerelő és a négy emberi járókelő csontvázas GLB-modell (public/models/, a tools/model-pipeline/figures.py generálja). A setupCharacters a GLTFLoaderrel tölti be őket a világ jelenetébe; betöltés közben (pár tized másodperc) nem rajzolódik szereplő, így a régi figura nem villan fel; ha a betöltés nem sikerül, a régi kockás figurák rajzolódnak (`G.figuresFailed`). A modell méterben, Y-felfelé készül; a placeFigure Z-felfelé fordítja, és `METER` = 0,18 világegységre méretezi: a régi kockás figurák méretére, amely az autóhoz, oszlopokhoz és állatokhoz illik (a házak ehhez képest kicsik; a település újratervezése hozza a világot egységes léptékre). A mozgás csontforgatás kódból: séta a sebességből számolt lépésütemmel, állás közben enyhe karlengés, a szerelő guggol a kötéstálcánál és egy állapotot változtató E után 1 másodpercig (markWork), de ha közben elindul, feláll; gyorsabb tempónál hosszabbat lép. FPS-ben és autóban a szerelő modellje rejtett; az állatok kockásak maradnak. Izometrikus nézetben a gyalogos sebesség (`G.walkSpeed`, nem mentődik) csillapítva éri el a `WALK_SPEED`-et, elengedéskor rövid kifutással áll meg; Shifttel (`walkTarget`, `RUN_FACTOR` = 2) a szerelő fut, a lépésütem és a lépéshossz a sebességből adódik.

Az árnyék és a felhők a petike-a-parkban megoldását követik. A sky.js a napfény árnyékát PCF-térképpel rajzolja; a térkép minden második képkockán frissül, és csak a 2-es rétegen lévő árnyékvetőket látja: a renderer.js a nem lapos kockákról külön példánylistát (caster) tölt, a szereplők és az autó ezen a rétegen is ott vannak, a talaj és az út nem vet árnyékot. A quality.js szintjei: 2 = 2048-as, 1 = 1024-es árnyéktérkép, 0 = napárnyék nélkül (ilyenkor caster sem készül). Asztali gépen 2-ről, érintőképernyős telefonon 1-ről indul; ha a játék 4 másodpercig átlagosan 25 kép/mp alatt fut, egy szinttel lejjebb vált, és a játék ezt kiírja. A ?quality=high|mobile|low cím rögzíti a szintet. A felhők nem vetnek árnyékot; FPS-ben az égen látszanak, izometrikusan nem (a látott terület kicsi, a felhő beborítaná).

A kockák közös geometrián, példányosítva rajzolódnak ki. Az alap és áttetsző keret egyenként 16 000 példány. A takaró objektumokat az occlusion.js választja ki: a szerelő közepétől és két szélétől (gyalog ±0,13, autóban ±0,38) a kamera felé futó látósugár a tárgy valódi alapterületét metszi-e, mielőtt a tárgy magassága fölé emelkedne (`sightBlocked` az elforgatott téglalapra, a BUILDING_FOOTPRINT és PROP_FOOTPRINT méretével; `sightBlockedRound` a fára, oszlopra, aknára). A szerelő mögötti tárgy nem válik áttetszővé, így a ház sem, amelynek ajtaja előtt áll. A mask mélységet ír, a ghost 22 százalékos fedettséggel rajzol. A kábelek vékony, egymásba érő, irányított szakaszokból állnak, enyhe belógással. A drawCable az oszlop–akna kapcsolatnál az akna felőli oszlopoldalon levezetést, majd a terep alatt vezetéket rajzol; az akna–akna kábel teljesen föld alatt halad. A föld alatti nyomvonal a térképen látható. A kézben lévő ideiglenes kábel továbbra is légkábeles előnézet. A drawPit az akna fedelére lapos türkiz keresztet rajzol, ha ott kötődoboz van; az akna–akna kábelek irányát a fedél szélén külön sárga jelölések mutatják. Az oszlopra szerelt doboz továbbra is térbeli. Bővítéskor figyeld a cursor és ghostCount értékét. A játékos ütközése egyszerűsített, a fák és oszlopok nem minden esetben szilárdak. Gyalog a tilos lépés helyett a movement.js `slide` 15°-onként, legfeljebb 85°-ig elforgatott, az elforgatás koszinuszával rövidített lépést próbál, így a szerelő az akadály mentén csúszik. Az utak rétegei (padka, szegély, aszfalt, felezővonal) 0,004-enként emelkednek (CURB_TOP, ASPHALT_TOP, MARK_TOP), hogy FPS-ben távolról se villódzzanak; a rámpán a három útréteg egy-egy dőlt lap (a cube tx, ty dőlése), alattuk szeletekből álló töltés. A rámpa, a lépcső, a támfal és a rámpa oldalfala sosem válik áttetszővé (a statikus kocka `solid` jelzője): áttetszőként a burkolat alatt a töltés lépcsős szeletei, a fal mögött a terasz zöld oldala látszott és villódzott; a takarásban csak a felső terasz peremcellái és az út vesznek részt. Az autó és az NPC ütközése az autó irányát követő téglalapot használ; a már túl közeli szereplőtől el lehet távolodni. A hat földi szereplő a járdák mentén halad, akadálynál visszafordul. A három madár dekoráció.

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

Ez alapvető szerkezeti ellenőrzés. Teljes sémaellenőrzés és verziózott migráció még nincs. A mentés a címhez kötött: a fejlesztői szerver (127.0.0.1:5173), a preview (127.0.0.1:4173) és egy statikus tárhely külön állást használ. A Vite-ra váltás előtti egyfájlos változat 127.0.0.1:5173-as mentése változatlanul betöltődik.
