# Tesztelés, hibakeresés és következő feladatok

## Automatizált ellenőrzés

Az npm test a tests/*.test.mjs fájlokat futtatja. A tesztek a tényleges modulokat importálják; a tests/dom-shim.mjs minimális DOM-ot (vászon, panel, 2D-kontextus) ad, így a modulok Node-ban betölthetők. A modulok egy közös `G` állapoton osztoznak, ezért a tesztsegédek (`setup`, `inventorySetup`) példányai minden hívás előtt a saját pályájukat állítják vissza. A tests/actions.test.mjs azt ellenőrzi, hogy minden panelgomb regisztrált műveletet hív, és nincs szöveges eseménykezelő. Az esetek a pálya méretét, a 4×6 pászmahatárt, az 1:2 osztás leágazási és betáphibáját, javítását és kötésbontását, a két doboz osztóinak elkülönítését, valamint a maximális két szintű osztóhierarchiát fedik. A teszt nem ellenőrzi a teljes felhasználói felületet.

Az új település tesztjei: a tests/terrain.test.mjs a terepmagasságot, a rámpa lejtését (legfeljebb 1:6), a lépcsőt, a támfalakat és a `canMove` szabályait, a tests/town.test.mjs a `fresh` településeket (előfizetők száma és megoszlása, panelházak 8–20 lakással, kezdőhely úton, készlet), a régi mentés betöltését és a 3-as geometria migrálásmentességét, a tests/props.test.mjs a telkek és díszletek elhelyezését (azonos szint, úttól távol), a lábnyomokat és a kiválogatást, a tests/moves.test.mjs falióra nélkül lépteti a mozgást mindkét rámpán (gyalog és autóval) és mindkét lépcsőn (gyalog; az autó elindul, de nem megy fel), az autó támfal melletti fordulását, a támfal fölötti ház elérhetetlenségét és a beszállás szintfeltételét. A böngészőteszt az új település indulását (kockaszám 16 000 alatt), a régi rajz rögzített mintáját (tests/fixtures/classic-cubes.json; hiánya hiba, újraírni `UPDATE_FIXTURES=1` mellett lehet), a terepre rajzolt kábeleket, szereplőket, az autó szintváltási szabályát és a térképet is ellenőrzi.

Az inventoritesztek a készletek áthelyezését, az eszközök felhasználását, a régi táska és kézben tartott eszköz migrációját, valamint a különböző típusú osztók leválasztását és visszavonását is ellenőrzik. A böngészőteszt az inventori felületét és a régi formátum betöltését is érinti.

A geometriatesztek a görbe utak, járdák, fák, házbejáratok és oszlopok távolságát, valamint a régi pálya átalakítását vizsgálják. Az akna–akna kapcsolat tesztje a lehetséges és elutasított építést, a jel továbbítását és a szakadást is lefedi. Az XP-tesztek a tényleges út hosszát, a közös infrastruktúra megosztását, az egyszeri jutalmat és a régi aktív házakat is lefedik. A kötéstálca foglaltság- és kettős kötési regressziót is kapott.

A társasháztesztek az elégtelen kapacitás elutasítását, a szintenként két lakást, a szükséges számú élő szálat, a szálkiesést és az XP elszámolását is vizsgálják. A növényzet helyét, a jármű sebességhatárát és az izometrikus mozgásirányt automatizált teszt védi; a böngészőteszt az épületmagasságokat, az utaktól távol maradó füvet, az utastéri kormányt és a régi mentés egylakásos házait is ellenőrzi.

A tests/ambient.test.mjs a forgalmat (átmenő utak, jobb sáv, haladás, visszaérkezés a szélen, megállás a szerelő előtt, ütközés), a galambok felrebbenését és visszaszállását, a szökőkútcseppeket és a hangbeállítás beolvasását (hibás tárolt érték, korlátok) ellenőrzi; a böngészőteszt a sandbox iframe-ben is (localStorage nélkül) betöltődő játékot. A hangok hallható részét kézzel kell kipróbálni. A 13. szakasz tesztjei: az autó mérete a szerelőhöz (METER), a bólintás a rámpán (és sík úton nincs), a megállás, dudálás és szöveg oldalról mellé lépve, valamint hogy a kocsiba kívülről nem, bentről csak kifelé lehet lépni. A tests/van.test.mjs a szerelőautó szélességét (egy sávon belül) és a méretfüggő szabályokat ellenőrzi; a moves.test és a böngészőteszt a kisebb furgon orrával, farával és beszállási távolságával számol. A tests/ids.test.mjs az azonosító-segédeket és a régi (K központ, C kábel, D osztó) field3 mintán az átalakítást ellenőrzi: végpontok, félkész kábel, kötések, előzmények, osztók, P azonosítós dobozok, ismételt betöltés. A tests/traydraw.test.mjs a szál- és pászmaszíneket, a spline-t és a kötés végpontjait ellenőrzi; a böngészőteszt a tálcán a spline-t az átmeneti színnel, az összecsukott pászmához húzott kötést és a vonalra kattintó bontást (visszavonással). A tests/tray3dlayout.test.mjs a 3D tálca kirendezését (szálvégek száma, sorrendje és színe, összecsukott pászma, osztóportok, kötések végpontjai, átfedésmentesség), a tests/tray3d.test.mjs a jelenet felépítését és a kattintási cél kiválasztását ellenőrzi; a böngészőteszt a 2D/3D kapcsolást (megjegyezve), a 3D-s kattintásos kötést görgetett panelben is, a kijelölés megmaradását nézetváltáskor, a foglalt végpont üzenetét, az osztóport kijelölését, a kötésre kattintó bontást visszavonással, valamint azt, hogy háromszori nyitás-zárás és másik panel után sem marad vászon vagy élő WebGL-nézet. A tests/drop.test.mjs a ház akna felőli falpontját és az akna irányjeleit (kimenő/bejövő) ellenőrzi; a network.test a helyzetfüggő E-t (azonnali kábelindítás, kábelválasztó, vizsgálat, hátsó ajtó). A tests/slots.test.mjs a slotlistát (egy slot típusonként, raktér és inventori darabszáma, tárolószűrés), az egyedi rajzokat és az osztók kimenetszámát ellenőrzi; a böngészőteszt a húzást mindkét irányba, a dupla kattintásos kiválasztást és a célzott tároló slotjait. A tests/help.test.mjs a súgó helyzethez illő billentyűlistáját (izometrikus, FPS, autó, csomópont, kötéstálca, kábel, térkép) ellenőrzi; a böngészőteszt a H kapcsolást, az O menüt és a panelfejléc ragadós bezárógombját, valamint hogy az alsó sávban nincs statikus billentyűlista (csak a végrehajtható funkciók). A terep takarási próbája azt is ellenőrzi, hogy a rámpa aljánál a burkolat, a fal tövében a támfal kövei nem válnak áttetszővé.  a minőségi szinteket, a ?quality= felülírást és a lassú gépen való visszaváltást (rövid akadásra, szünetben és rögzített szinten nem vált), a tests/sky.test.mjs az árnyékkeretet, a felhők sodródását és láthatóságát ellenőrzi. A böngészőteszt ?quality=low címmel fut, hogy az időzítéses mérések a videókártyától függetlenek legyenek; a napárnyékot külön lap ellenőrzi ?quality=high mellett.

Az npm run test:browser a Vite JS API-jával újraépíti a dist könyvtárat, a tests/static-server.mjs helyi kiszolgálójáról tölti be, ideiglenes Chrome-profilt nyit, ellenőrzi a WebGL indulását és V váltást. Valós billentyűnyomásokkal ellenőrzi, hogy izometrikus nézetben mind a négy kameraállásban a W felfelé, a D jobbra, az S lefelé, az A balra viszi a szerelőt a képernyőn; vizsgálja az NPC melletti elhaladást, a megállást és a tolatást; ellenőrzi a járdán közlekedő szereplőket és a régi mentés ismételt betöltését is. Közvetlen játékfüggvényekkel köt be egy házat. Külön sandbox keretben (a kiszolgáló /__keret oldalába ágyazva, mert Chrome nem enged about:blank alól helyi címre mutató keretet) valós kattintással és egérmozgással vizsgálja a tartalék vezérlést. A tesztkód a `window.__game` és a `G` hatókörében fut, így a játék neveit (g, me, fresh, cube …) közvetlenül használhatja; a rajzolófüggvények felülírása a renderer `testHooks` objektumába kerül. A teszt nem helyettesíti a tényleges gyaloglást, az összes kattintást és a grafikai szemlét.

A tests/figures.test.mjs a tools/model-pipeline/figures.py által generált GLB-ket ellenőrzi (27 csont Mixamo-névvel, színes, skinnelt háló, talp y = 0-n, eltérő magasságok, együtt 1 MB alatt); a tests/characters.test.mjs a világba illesztést, a lépésütemet, a guggolás feltételét és a markWork állapotfigyelését. A böngészőteszt a betöltött modellek helyét, talpmagasságát és magasságát, a gyorsulást és kifutást, a sétát, a guggolást a tálcánál és munka után, a rejtést FPS-ben és autóban, az új pályához igazodást, valamint a modellkérések letiltásakor a kockás tartalékot, késleltetett betöltésnél pedig azt, hogy a régi figura nem villan fel.

## Kézi kiadási ellenőrzés

| Próba | Várt eredmény |
|---|---|
| H, új játék 1, majd 20 házzal | A számláló pontos, egy központ, kilenc oszlop és legalább egy akna |
| V, kattintás, egér, A/D, Esc | A nézési irány oldalazáskor nem változik. Esc visszaadja a kurzort |
| Váltás izometrikus nézetbe, négy jobbra forgatás | A kiinduló kamera visszatér, takaró ház áttetsző, távolodva újra fed |
| Egy ház ajtaja előtt állva négy jobbra forgatás | A ház csak akkor áttetsző, amikor a kamera felől a szerelő mögött van |
| Shift + W izometrikusan és FPS-ben | A szerelő kétszeres tempóval fut, hosszabbakat lép; elengedve újra sétál |
| F, vezetés FPS-ben és izometrikusan, F, B az autó mögött | A kerekek forognak és kormányoznak; a műszerfal látszik; az ajtó nyílik és a raktér elérhető |
| B-vel több kábel, kötődoboz, PLC és FBT osztó felvétele; I | A teljes inventori látható, az eszköz és az osztó típusa kiválasztható |
| Első vég, X, visszatétel | Nincs új él, a készlet visszaáll |
| Központból házra, illetve foglalt célra próbált kábel | A második rögzítés sikertelen, az első vég visszavonható |
| O → A → H, mindkét dobozban szálkötés | Csak teljes folytonosság esetén aktív a ház |
| 1:2 osztás, húzás és kattintás, majd ág bontása | A másik ház kapcsolata megmarad |
| Két osztószint és szálkötés-típusok | Az első és második szint elkülönül, a Vágott/Átmenő/Csatlakozó típus látható |
| Hibaindítás és javítás | A térkép, fejléc és javításszám követi a változást |
| Frissítés félbehagyott kábelezésnél | Az első pont és a kézben lévő eszköz visszatér |
| Izometrikus séta négy irányba, kötéstálca, E kábelrögzítéssel, V és autó | A szerelő és a járókelők lépnek, talpuk a talajon; a tálcánál és munka után guggol; FPS-ben és autóban a szerelő modellje nem látszik |
| Új játék 20 házzal: séta a rámpán és a lépcsőn (W), a támfal előtt megállás | A szerelő szintet vált, a falon nem megy át; talpa a terepen áll |
| Autó a rámpán, beszállás másik szintről | Az autó felmegy a rámpán; másik szintről az üzenet szerint nem lehet beszállni |
| Panelház mellett FPS-ben és izometrikusan, egy panelház bekötése | A takaró épület áttetsző; a bekötés a szokásos szabály szerint működik |
| M térkép az új településen | Szintárnyalat, támfal, rámpanyíl, ütközésmentes feliratok |
| Régi mentés betöltése | A régi, sík település jelenik meg változatlanul |
| Legalább két külön doboz D1 osztóval | Az egyik ág hibája nem táplálhatja a másikat. Regressziós teszt védi |

## Hibakeresés

- Ha az npm parancsfájl futtatását a PowerShell tiltja, használd az npm.cmd változatot. A gép házirendjének módosítása szükségtelen.
- Ha az 5173-as port foglalt, a Vite leáll (`strictPort`); állítsd le a másik folyamatot, mert más porton a böngésző külön mentést használ. Ha üres az oldal, ellenőrizd a konzol első hibáját, a WebGL elérhetőségét és a kiszolgáló terminálját. A dist/index.html-t kiszolgálón keresztül nyisd meg (`npm run preview`), fájlként a modulok nem töltődnek be.
- Ha egy új modul nem jelenik meg a buildben, ellenőrizd, hogy valamelyik modul (végső soron a main.js) importálja-e.
- Eltűnt jel esetén vizsgáld a konzolban a `__game.node('O2')`, `__game.incoming(__game.node('O2'))`, `__game.G.g.edges`, `__game.G.live` és `__game.G.active` értékeit. A dist fájl szerkesztése helyett javítsd a megfelelő src fájlt.
- Teljesítményproblémánál mérd a frame és scene futását a böngésző Performance lapján. A terep és a HUD jelenleg minden képkockában újraépül.

## Javasolt sorrend a további fejlesztéshez

1. Verziózott mentés, export és import. A régi field3 érték betöltését és hibás bemenetnél az eredeti állás megőrzését teszteld.
2. Az ES-modulokra váltás megtörtént (Vite, `G` állapot, `data-action` gombok). Következő lépés a petike-a-parkban kamera- és szereplőkezelésének átvétele, majd a település újratervezése.
3. Állandó terep külön renderelése, ütközésvizsgálat, útvonalak és változatosabb utcahálózat. A teljesítményt ugyanazon a mentésen hasonlítsd össze.
4. Opcionális szakmai bővítésként valós hossz- és csillapításmodell. A paramétereket külön specifikáció alapján add meg.

## Első kérés Claude Code-ban

> Olvasd el a CLAUDE.md és docs/ARCHITEKTURA.md fájlokat. Készíts tervet a mentések verziózására és JSON exportjára. Mutasd be, hogyan töltenél be egy régi field3 mentést, és hogyan őriznéd meg az aktuális játékot hibás import esetén. A megvalósítás előtt ismertesd a javasolt teszteket.

A fenti feladatok tervek. A csoportos játék, központi mentés, felhasználókezelés, munkalapok és gazdasági szimuláció szintén nincsenek megvalósítva.
