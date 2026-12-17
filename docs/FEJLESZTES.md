# Tesztelés, hibakeresés és következő feladatok

## Automatizált ellenőrzés

Az npm test a tests/network.test.mjs fájlt futtatja. A node:vm izolált környezetben a tényleges state, town és network forrást olvassa minimális DOM-helyettesítéssel. Az esetek a pálya méretét, a 4×6 pászmahatárt, az 1:2 osztás leágazási és betáphibáját, javítását és kötésbontását, a két doboz osztóinak elkülönítését, valamint a maximális két szintű osztóhierarchiát fedik. A teszt nem ellenőrzi a teljes felhasználói felületet.

Az inventoritesztek a készletek áthelyezését, az eszközök felhasználását, a régi táska és kézben tartott eszköz migrációját, valamint a különböző típusú osztók leválasztását és visszavonását is ellenőrzik. A böngészőteszt az inventori felületét és a régi formátum betöltését is érinti.

A geometriatesztek a görbe utak, járdák, fák, házbejáratok és oszlopok távolságát, valamint a régi pálya átalakítását vizsgálják. Az akna–akna kapcsolat tesztje a lehetséges és elutasított építést, a jel továbbítását és a szakadást is lefedi. Az XP-tesztek a tényleges út hosszát, a közös infrastruktúra megosztását, az egyszeri jutalmat és a régi aktív házakat is lefedik. A kötéstálca foglaltság- és kettős kötési regressziót is kapott.

A társasháztesztek az elégtelen kapacitás elutasítását, a szintenként két lakást, a szükséges számú élő szálat, a szálkiesést és az XP elszámolását is vizsgálják. A növényzet helyét, a jármű sebességhatárát és az izometrikus mozgásirányt automatizált teszt védi; a böngészőteszt az épületmagasságokat, az utaktól távol maradó füvet, az utastéri kormányt és a régi mentés egylakásos házait is ellenőrzi.

Az npm run test:browser újragenerálja a dist könyvtárat, ideiglenes Chrome-profilt nyit, ellenőrzi a WebGL indulását és V váltást. Valós billentyűnyomásokkal ellenőrzi, hogy izometrikus nézetben mind a négy kameraállásban a W felfelé, a D jobbra, az S lefelé, az A balra viszi a szerelőt a képernyőn; vizsgálja az NPC melletti elhaladást, a megállást és a tolatást; ellenőrzi a járdán közlekedő szereplőket és a régi mentés ismételt betöltését is. Közvetlen játékfüggvényekkel köt be egy házat. Külön sandbox keretben valós kattintással és egérmozgással vizsgálja a tartalék vezérlést. A teszt nem helyettesíti a tényleges gyaloglást, az összes kattintást és a grafikai szemlét.

## Kézi kiadási ellenőrzés

| Próba | Várt eredmény |
|---|---|
| H, új játék 1, majd 20 házzal | A számláló pontos, egy központ, kilenc oszlop és legalább egy akna |
| V, kattintás, egér, A/D, Esc | A nézési irány oldalazáskor nem változik. Esc visszaadja a kurzort |
| Váltás izometrikus nézetbe, négy jobbra forgatás | A kiinduló kamera visszatér, takaró ház áttetsző, távolodva újra fed |
| F, vezetés FPS-ben és izometrikusan, F, B az autó mögött | A kerekek forognak és kormányoznak; a műszerfal látszik; az ajtó nyílik és a raktér elérhető |
| B-vel több kábel, kötődoboz, PLC és FBT osztó felvétele; I | A teljes inventori látható, az eszköz és az osztó típusa kiválasztható |
| Első vég, X, visszatétel | Nincs új él, a készlet visszaáll |
| Központból házra, illetve foglalt célra próbált kábel | A második rögzítés sikertelen, az első vég visszavonható |
| O → A → H, mindkét dobozban szálkötés | Csak teljes folytonosság esetén aktív a ház |
| 1:2 osztás, húzás és kattintás, majd ág bontása | A másik ház kapcsolata megmarad |
| Két osztószint és szálkötés-típusok | Az első és második szint elkülönül, a Vágott/Átmenő/Csatlakozó típus látható |
| Hibaindítás és javítás | A térkép, fejléc és javításszám követi a változást |
| Frissítés félbehagyott kábelezésnél | Az első pont és a kézben lévő eszköz visszatér |
| Legalább két külön doboz D1 osztóval | Az egyik ág hibája nem táplálhatja a másikat. Regressziós teszt védi |

## Hibakeresés

- Ha az npm parancsfájl futtatását a PowerShell tiltja, használd az npm.cmd változatot. A gép házirendjének módosítása szükségtelen.
- EADDRINUSE esetén adj másik PORT értéket. Ha üres az oldal, ellenőrizd a konzol első hibáját, a WebGL elérhetőségét és a kiszolgáló terminálját. A src/index.html helyett a fejlesztői URL-t vagy a dist fájlt nyisd meg.
- Ha nem változott a build, ellenőrizd a sablonban a fájlhivatkozást. A build jelenleg csak a helyi script src fájlokat és a style.css-t ágyazza be.
- Eltűnt jel esetén vizsgáld a konzolban a node('O2'), incoming(node('O2')), g.edges, live és active értékeit. A dist fájl szerkesztése helyett javítsd a megfelelő src fájlt.
- Teljesítményproblémánál mérd a frame és scene futását a böngésző Performance lapján. A terep és a HUD jelenleg minden képkockában újraépül.

## Javasolt sorrend a további fejlesztéshez

1. Verziózott mentés, export és import. A régi field3 érték betöltését és hibás bemenetnél az eredeti állás megőrzését teszteld.
2. A gráflogika leválasztása a DOM-ról, globális eseménykezelők cseréje addEventListener hívásokra. Csak ezután válts böngészőoldali ES-modulokra az offline build megőrzésével.
3. Állandó terep külön renderelése, ütközésvizsgálat, útvonalak és változatosabb utcahálózat. A teljesítményt ugyanazon a mentésen hasonlítsd össze.
4. Opcionális szakmai bővítésként valós hossz- és csillapításmodell. A paramétereket külön specifikáció alapján add meg.

## Első kérés Claude Code-ban

> Olvasd el a CLAUDE.md és docs/ARCHITEKTURA.md fájlokat. Készíts tervet a mentések verziózására és JSON exportjára. Mutasd be, hogyan töltenél be egy régi field3 mentést, és hogyan őriznéd meg az aktuális játékot hibás import esetén. A megvalósítás előtt ismertesd a javasolt teszteket.

A fenti feladatok tervek. A csoportos játék, központi mentés, felhasználókezelés, munkalapok és gazdasági szimuláció szintén nincsenek megvalósítva.
