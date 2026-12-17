# Játékos kézikönyv

A cél minden H jelű igényhelyre eljuttatni a központ optikai jelét. A fejléc az aktív házak számát mutatja. Az összes ház bekötése után folytatható a karbantartás. Nincs időkorlát vagy külön győzelmi képernyő.

## Kezelés

| Billentyű | Funkció |
|---|---|
| W / S | Előre / hátra az aktuális irányban |
| A / D | Gyalogos FPS-ben oldalazás, izometrikus nézetben fordulás, járműben kormányzás |
| V | Izometrikus és belső nézet váltása |
| Bal / jobb nyíl | Izometrikus kamera negyedfordulata |
| Görgő | Izometrikus nagyítás, kicsinyítés |
| Egérhúzás | Izometrikus gyalogos irányváltás |
| Kattintás, egér vagy négy nyíl | FPS-ben körülnézés gyalogosan |
| F | Beszállás az autó közelében vagy kiszállás |
| B | Hátsó ajtó nyitása és raktér megnyitása, illetve ajtó zárása, gyalog az autó mögött |
| I | Inventori megtekintése és eszköz kiválasztása gyalog |
| E | Kiválasztott eszköz használata, üres kézzel vizsgálat és helyszíni eszközválasztás |
| X | Első rögzítés törlése, a kábel kézben marad |
| T | Kötéstálca a közeli doboznál |
| M | Térkép megnyitása és bezárása |
| H | Súgó, hibaszimuláció vagy új játék 1–20 házzal |
| Esc | Egér felszabadítása, panel vagy térkép bezárása |

A képernyő alján ellenőrizd a kiválasztott pont azonosítóját. A játék a legközelebbi elérhető ponttal dolgozik. Állj az autó mögé, és B-vel nyisd ki a hátsó ajtót: a megjelenő raktérpanelről több kábelt, kötődobozt és különböző méretű PLC vagy FBT osztót is felvehetsz vagy visszatehetsz. Esc bezárja a panelt, de az ajtó nyitva marad; mögötte B-vel zárható, majd újra kinyitható. Beszálláskor az ajtó automatikusan bezárul. I-vel az autótól távol is megtekintheted az inventoridat, és kiválaszthatod a következő kábelt vagy kötődobozt. Üres kézzel E-nél a pont paneljén is választhatsz felszerelést. Az elkezdett kábel befejezéséig vagy visszavonásáig a raktér, az eszközváltás és a beszállás le van tiltva. X után a kábel az inventoriban marad.

## Első bekötés

1. Induláskor állj az autó hátsó ajtajához, nyomj B-t, és vegyél fel egy 2 × 6-os kábelt. Esc után I-vel válaszd ki. Ez két pászmát jelent, pászmánként hat szállal.
2. Keresd meg a K központot. Amikor az alsó sorban K látszik, nyomj E-t. Sétálj az O2 oszlophoz, majd újra E. A központ minden induló szálra jelet ad.
3. Menj az autóhoz. B-vel vegyél fel kötődobozt, I-vel válaszd ki. O2-nél E-vel szereld fel.
4. B-vel vegyél fel, I-vel válassz 1 × 1-es kábelt. O2-nél E, majd egy H jelű háznál E. A fizikai út kész, a ház még inaktív.
5. O2-nél T. A bal oldalon kattints a C1·P1·Sz1 szálra, majd a jobb oldalon a C2·P1·Sz1 szálra. Balról jobbra húzással is köthetsz. A sorszámok új, üres pályára vonatkoznak.
6. Esc, majd M. Ellenőrizd, hogy a ház zöld lett. A × jelű foglalt végpontra kattintva bonthatod a kötést.

## Két ház ellátása egy szálról

Építs második leágazást O2-ről egy másik házhoz, például C3 kábellel. B-vel az autóból vegyél fel egy PLC vagy FBT 1:2 osztót. O2-nél T, majd a szabad szál melletti megfelelő osztógomb. Ha szükséges, bontsd a korábbi közvetlen kötést. Az első osztó azonosítója D1. A PLC és az FBT jelenleg azonos optikai szabályok szerint működik.

| Bal oldal | Jobb oldal |
|---|---|
| C1·P1·Sz1 | D1 |
| D1·1 | C2·P1·Sz1 |
| D1·2 | C3·P1·Sz1 |

A ● a rendelkezésre álló jelet mutatja. A szín mellett mindig nézd a pászma és a szál számát is. Az osztó beszerelése önmagában nem kapcsolja össze a végpontokat.

## Pászmacsoportok és osztóhierarchia

A kötéstálca bal és jobb oldala pászma szerint csoportosítja a szálakat. A P1, P2 és további címekre kattintva az adott csoport összecsukható vagy kinyitható. Az D azonosítók osztóbemenetet és osztókimenetet jelölnek.

A bal oldali szabad szál vagy első szintű osztókimenet melletti gombokkal válaszd ki az inventoriban lévő PLC vagy FBT osztót és a méretét. Egy első szintű osztó közvetlenül optikai szálra kerül. A második szintű osztó egy első szintű osztókimenetre kapcsolódhat. Harmadik szint nem építhető. Leválasztáskor az érintett osztók visszakerülnek az inventoriba; a visszavonáshoz újra rendelkezésre kell állniuk.

A kötéstálca bal oldalon a bemenő szálakat, középen az osztókártyákat, jobb oldalon pedig a kimenő kábel szálait jeleníti meg. Az első szint zöld szegéllyel, a második narancssárga szegéllyel különül el. Egy osztó bemenete a bal oldali szálhoz vagy első szintű kimenethez köthető, kimenete pedig kimenő szálhoz vagy második szintű osztóbemenethez.

Kötéstípusok: szál–szál kapcsolat „Átmenő”, szál–osztó vagy osztó–szál kapcsolat „Csatlakozó”. A még nem használt bal oldali szálon a „Vágott kötés” művelet „lezárt” állapotot hoz létre.

## Térkép, javítás és bontás

K a központ, O az oszlop, A az akna, H a ház. A kék nyíl a játékos. Zöld ponton van jel, szürke ponton nincs. A sárga kábel jel nélküli, a piros szakasz szakadt. A közvetlenül érintett fogadó pont piros lehet, az utána lévő házak szürkék.

H alatt szimulálj hibát egy működő hálózaton. M-mel térj vissza. Üres kézzel menj a piros szakasz egyik végéhez, E, majd Szakadás javítása. Ha valamit tartasz, B alatt tedd vissza. Ellenőrizd újra a térképet. Ha a ház szürke marad, kövesd visszafelé a kötéseket, az osztó betápját és a további hibákat.

Kábelt levélponttól kezdve bonthatsz. A szakasz visszakerül a készletbe, a hozzá tartozó szálkötések törlődnek. Az új játék felülírja az aktuális állást.

## Egér és mentés

FPS-ben kattints középre. Ha a böngésző engedi a Pointer Lock használatát, a kurzor eltűnik és korlátlanul forgathatod a kamerát. Korlátozott előnézetben egy kör jelenik meg. A középtől kis távolságra folyamatos a fordulás, új kattintással megáll. A kurzor ilyenkor fizikailag elhagyhatja a játékot. A nyílbillentyűk is működnek. A megbízhatóbb rögzítéshez használd a helyi fejlesztői címet külön lapon.

A mentés automatikus, böngészőhöz és webcímhez kötött. A különböző portok, a localhost, a 127.0.0.1 és a fájlként megnyitott példány külön állást használhatnak. Tiltott tárhelynél a játék használható, de az előrehaladás elveszhet. A korábbi HTML állása nem kerül át automatikusan.
