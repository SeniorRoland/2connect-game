# Kamera és szereplők a petike-a-parkban mintájára – terv

Dátum: 2026-12-17 · Állapot: jóváhagyásra vár (építői ellenőrzés után)

## Szándék

A 2Connect izometrikus nézete és szereplői legyenek olyan kényelmesek és élők, mint a petike-a-parkban játékban. Ez a település újratervezésének (főtér, bevásárlóközpont, kertváros, lakótelep) előkészítése: előbb a kamera és a szereplők, utána a település, külön tervben.

Két egymásra épülő rész, két feature ágon:

1. **Kamera** (`feature/kamera`, a develop-ból).
2. **Szereplők** (`feature/szereplok`, a kamera ága után).

## Célok

### 1. Kamera (izometrikus nézet)

- **Követés:** a kamera célpontja finoman (csillapítva, a Petyus `damp` függvényével, k ≈ 3) követi a szerelőt, autóban az autót. Nincs merev ráültetés.
- **90 fokos forgatás áttűnéssel:** a ← → nyíl továbbra is 90 fokkal fordít, de a nézet egy rövid, sima áttűnéssel érkezik (k ≈ 7), nem ugrik.
- **Szabad forgatás:** az egér középső gombjával húzva a nézet tetszőleges szögbe fordul. A következő nyílnyomás a legközelebbi „sarok” nézetre (45° + k·90°) áll, a Petyus `turnView` logikája szerint.
- **Körülnézés:** a bal egérgombbal húzva a nézet elcsúszik. Elengedés után kb. 3 másodperccel finoman visszatér a szerelőre. A húzás nem indíthat egérrögzítést, és nem számít kattintásnak.
- **Nagyítás:** görgő (mint most, de csillapítva érkezik), `+` / `−` lépésenként, `0` alaphelyzet. A tartomány a mostani marad (`G.scale` 0,95–4).
- **Képernyőhöz igazított mozgás:** a W/A/S/D iránya a nézet *aktuális* szögéből számolódik, így áttűnés és szabad forgatás közben is a képernyőn fel/le/balra/jobbra visz.

### 2. Szereplők (csontvázzal mozgatott 3D modellek)

- **Modellek:** egy szerelő és négy járókelő, kockás (4 cm-es voxel) stílusban, mint a Petyus modelljei. Kódból készülnek, nem kézzel modellezve.
- **Készítés:** a 2Connect kap egy `tools/model-pipeline` mappát. Ebben a Petyusból átvett `rig.py` és a voxelírás mellett egy új szkript (`figures.py`) kockánként leírja a figurákat, csontozza őket (27 csontos, Mixamo-nevű csontváz), és GLB-ként a `public/models/` mappába írja őket. A GLB-k a tárolóba kerülnek; a játék futtatásához nem kell Python, csak a figurák módosításához.
  - **Szerelő:** narancs láthatósági mellény fényvisszaverő csíkkal, sötétkék munkanadrág, sárga sisak, munkacipő.
  - **Járókelők:** négy különböző figura eltérő magassággal, testalkattal, ruhaszínnel és hajjal (a mostani négy szín-változat utódai).
- **Betöltés:** a játék a three `GLTFLoader`-ével tölti be őket; a Petyus `rigFromSkinned` mintájára a csontokhoz egységes kezelőfelületet kapnak (`hip`, `knee`, `sh`, `apply`). A modell Y-felfelé tengelyét egy befoglaló csoport forgatja a 2Connect Z-felfelé világába; a méretet egy állandó (`METER` ≈ 0,18 egység/méter, a mostani kb. 0,32 egység magas emberhez igazítva) adja.
- **Mozgás (a csontok forgatásával, kódból, ahogy a Petyusban):**
  - séta: a csípő és a térd lépésre hajlik, a karok ellentétesen lengenek, a lépés üteme a sebességhez igazodik;
  - állás: enyhe testsúly-áthelyezés, légzés;
  - szerelő munka közben: guggolás és előrenyúlás, amíg a kötéstálca (T) nyitva van, és kb. 1 másodpercig egy elvégzett művelet (E) után.
- **A szerelő mozgása izometrikus nézetben:** a sebesség gyorsulva és lassulva változik (csillapítás, Petyus k ≈ 10), az arc iránya simán fordul (k ≈ 14), nem egy lépésben.
- **Láthatóság:** FPS nézetben és az autóban a szerelő modellje nem látszik (mint most). Az állatok (kutya, macska) maradnak a mostani kockás rajzolásnál.
- **Tartalék:** amíg a modellek nem töltődtek be, vagy ha a betöltés hibázik, a mostani kockás figurák rajzolódnak. A Node-tesztek modellek nélkül futnak.

## Nem cél

- A település, az utak, a házak és a méretarány (méterre váltás) – ez a következő terv.
- Az FPS nézet és az autóvezetés irányítása.
- A takaráskor áttetsző házak és fák megoldásának cseréje.
- Mixamo-animációs klipek; a mozgás kódból forgatja a csontokat.
- Állatmodellek, új szereplőtípusok, a gyalogosforgalom útvonalainak megváltoztatása.
- A `field3` mentés szerkezete nem változik (a nézet szöge, a nagyítás és a körülnézés nem mentődik).

## Nem lehet (kudarc akkor is, ha műszakilag működik)

- A W/A/S/D bármely nézetszögnél nem a képernyő szerinti irányba visz.
- A forgatás vagy a körülnézés után a szerelő kikerül a képből, és nem tér vissza.
- A játék a modellek betöltéséig fekete vagy üres képet mutat, vagy betöltési hiba esetén nem indul.
- A szereplők lebegnek, a földbe süllyednek, vagy nem a haladási irányba néznek.
- Érezhető akadozás a mostani gépen a modellek miatt.

## Korlátok

- Three.js 0.187.0 (a `GLTFLoader` a `three/addons` alól), Vite-build, relatív hivatkozások: a GLB-k a `public/models/`-ból `./models/...` úton töltődnek, almappából kiszolgálva is.
- Mellékhatás csak `setup…` függvényben (CLAUDE.md); a logikai modulok Node-ból importálhatók maradnak.
- A 2Connect világ: Z felfelé, a three-pozíció `(x, -y, h)`.
- Python 3 + `numpy`, `pygltflib`, `trimesh` (ezen a gépen megvan) csak a figurák újragenerálásához.
- A H menü, a HUD és a kézikönyv frissül az új irányítással (CLAUDE.md).

## Megközelítések

1. **A Petyus módszere: Python-szkript → GLB → betöltés a játékban** – *ezt választottad.* Ugyanaz az út, amin a később saját modellek is érkezhetnek; a csontozás Pythonban már kész. Ára: Python kell a figurák módosításához, kb. 0,6–0,8 MB GLB, rövid betöltés indításkor.
2. Figurák kódból, a böngészőben, fájl nélkül – nincs Python és letöltés, de a csontozást újra kellene írni JavaScriptben, és a GLB-betöltés kipróbálatlan maradna.
3. A Petyus szereplőkódjának teljes átmásolása – kevés új kód, de tele Petyus-specifikus részekkel és Y-felfelé világgal; a kigyomlálás drágább.

A kamera mindháromnál azonos: a Petyus `camera.js` / `viewturn.js` / `input.js` logikájának célzott átvétele a 2Connect tengelyeire.

## Eldöntött kérdések (a beszélgetésből)

- Szereplők: csontvázzal mozgatott 3D modellek (2. lehetőség az első körben).
- A modellek forrása: kódból generált voxelfigurák (B), nem kézzel készített modellek.
- Készítési út: Python-pipeline + GLB (1. megközelítés).
- Sorrend: kamera → szereplők → település; külön ágakon.

## A tervező döntései (javítható)

- A csillapítási állandók a Petyus értékei (kamera 3, forgatás 7, sebesség 10, irány 14); a kézi próba után hangolhatók.
- Szabad forgatás középső egérgombbal; a nyíl a sarok nézetre lép. Billentyűs szabad forgatás nincs.
- Körülnézés bal gombos húzással, 3 másodperc múlva visszatér.
- `METER` ≈ 0,18; a település tervében méterre váltáskor ez 1 lesz.
- A szerelő guggolása a kötéstálcához és az E művelethez kötött.
- Négy járókelőmodell, mert most négy emberi járókelő van (a hat szereplőből kettő állat).
- A guggolás a kötéstálca nyitva tartása alatt is fut, de nem kell látszania: a tálca panelje eltakarja a szerelőt, a kamera ehhez nem igazodik. Jól látszani az E művelet utáni kb. 1 másodpercben és a tálca bezárásakor fog. „Elvégzett művelet” az az E, amely ténylegesen megváltoztatja a játékállapotot.
- Szabad szögből a nyíl a nyíl irányában következő sarok nézetre lép (Petyus ceil/floor logika).
- A `0` csak a nagyítást állítja vissza; a körülnézés magától tér vissza.
- A takaró házak, fák áttetszővé tétele és a feliratok elrejtése körülnézés közben is a szerelőhöz igazodik.
- Az autó izometrikus irányítása nem változik.
- A `feature/szereplok` a `feature/kamera` végéről ágazik le (a develop-ba olvasztás csak kérésre).
- A négy modell a négy emberi járókelőhöz (0., 2., 4., 5. sorszám) tartozik; ma az ingszín `i % 4` miatt csak három szín látszik.
- A teljesítményt ezen a gépen mérjük.

## Ellenőrzés

- Node: a kamera matematikája (csillapított követés, sarokra lépés szabad szögből, képernyőirányú mozgás tört szögnél) tiszta függvényként, tesztelve.
- Böngészőteszt: a mostani négy kameraállásos W/A/S/D-teszt a forgatás áttűnése *után* és egy szabad szögnél is; a nagyítás `+`/`−`/`0`; húzás utáni visszatérés; a modellek betöltése a buildből; a szerelő modellje FPS-ben és autóban rejtve; tartalék kockás figura modell nélkül.
- Kézi próba: forgatás, körülnézés, nagyítás, séta és guggolás látványa; a mentés nem változik.

## A kivitelezőre marad

- A figurák pontos voxelméretei és színei a fenti leírás keretein belül.
- A modulfelosztás (pl. `camera.js`, `characters.js`) és a kamera-állapot mezői a `G`-n.
- A sétaanimáció szögei és ütemezése.
