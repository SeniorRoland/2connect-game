# A plan.md módosításainak rendszerezése és ütemterve

Forrás: a gyökérben levő `plan.md` (javítási jegyzet). Állapot: develop, `e5cb77c` (a település újratervezése után).

## 1. Ami már kész vagy részben kész

| plan.md pont | Állapot |
|---|---|
| Legyen gitignore | **Részben kész.** Van `.gitignore` (node_modules, dist, .env, IDE). A petike mintájából hiányzik a modellgyártó kimenete (`__pycache__/`, `*.pyc`, `tools/model-pipeline/preview.png`) és a rendszerfájlok (`.DS_Store`, `Thumbs.db`). Apró kiegészítés. |
| Karakter tudjon guggolni | **Kész** (E munkavégzéskor és a tálcánál guggol). A **futás** még hiányzik. |
| Karakterek, állatok arányosak legyenek | **Nagyrészt kész.** Egységes léptékű szereplők; a település átépítésével a házak is arányosak. Az állatok léptékét kézi próbán érdemes még megnézni. |
| A központ legyen távolabb a lakott területtől | **Kész** az új településen (a K a lakótelep szélén, oszlopsorral, a legközelebbi telektől ~6,9 egységre). |

## 2. Hátralevő módosítások témák szerint

### A) Szereplők és mozgás (kicsi–közepes)
1. **„Aura” a karakterek körül.** A szerelő nem tud a járókelőkhöz 0,25 egységnél (~1,4 m) közelebb menni (`personBlocksMovement`, src/loop.js), és a járókelők is nagy távolságot tartanak (`clearPath`: 0,29–0,36). Ezeket kb. 0,12–0,15-re kell csökkenteni.
2. **Futás.** Például Shift + mozgás esetén kb. 2× sebesség, gyorsabb lépésütem és hosszabb lépés (`stepRate`, `stride`). Ez irányításváltozás, ezért a H menüt, a HUD-ot és a kézikönyvet is frissíteni kell.
3. **A karakter túl vékony.** A GLB-modellek a `tools/model-pipeline/figures.py`-ban készülnek. Szélesebb törzs, váll és végtagok kellenek, majd a modellek újragenerálása.
4. **A tárgyak csak akkor legyenek áttetszők, ha a karaktert takarják.** Ma is ez a cél (`blocks()`), de a takarási sáv széles (0,13 egység + a tárgy sugara), és nem csak a szerelő mögötti tárgyakat érinti. Pontosítani kell a felhasználóval, hol tapasztalja a hibát.

### B) Látvány (közepes)
5. **Árnyékolás a petike mintájára.** A petike irányított napfényt használ árnyéktérképpel (PCF, 2048², bias −0,0005, normalBias 0,02). Itt az árnyéknak a kamerát kell követnie, mert a pálya nagy (30×30). Az ideiglenes, „lapos” árnyéklapok kiválthatók. Teljesítményt mérni kell.
6. **Felhők.** Lassan sodródó voxelfelhők az égen, FPS-ben is láthatók. Izometrikusan a felhők árnyéka is mutatós lehet; ez opcionális.

### C) Képernyők és súgó (közepes)
7. **X gomb a képernyők fejlécén.** A fejléc ragadós legyen, a tartalom görgetésekor is látsszon. Ez minden panelre vonatkozik (inventori, tálca, menü, súgó).
8. **Súgó a petike mintájára.** Ehhez meg kell nézni a petike súgójának felépítését (lapok vagy fejezetek, billentyű-ikonok).

### D) Környezet: oszlop és passzív eszköz (kicsi)
9. **Vékonyabb oszlopok.** Ma 0,037-es félszélességűek (~0,4 m átmérő); kb. 0,025-re csökkenthetők.
10. **A passzív berendezés kisebb legyen**, az oszlop egyik oldalán kiálló dobozként, a mostaninál magasabban. Ma a doboz körbeöleli az oszlopot 0,47 magasságban. A kábelvégek rajzát is az új dobozhelyhez kell igazítani.

### E) Inventori (nagy, grafikus felület)
11. **Grafikus inventori.**
    - Külön slot minden tárgytípusnak, az azonos típusú tárgyak egy slotban, darabszámmal.
    - Minden tárgy rajzzal jelenik meg, az azonosítója és a típusa szövegként.
12. **Kiválasztás dupla kattintással.**
13. **Pakolás egérrel.** Bal oldalon a furgon raktere, jobb oldalon az inventori, a kettő között húzással lehet pakolni (gombok helyett).

### F) Billentyűk és kábellehelyezés (közepes; az E-re épül)
14. **Helyzetfüggő billentyűk.** Az E a közelben levő tárgytól függően mást csinál: például a furgon ajtaját is nyitja.
15. **Kábeltípus választása.** Ha több kábeltípus van az inventoriban, az E először az inventorit nyitja meg, és onnan kell kiválasztani a kábelt. A felhasználó jobb ötletet kér, javaslat a **3. pontban**.
16. **Aknából a házba vezetett bekötés.** A ház akna felőli oldalán egy cső áll, abból jön fel a kábel a földből, és a házon levő kis dobozba fut.
17. **Az aknából kiinduló kábel iránya** jelölve legyen az akna fedelén.

### G) A szálkötés (tálca) átalakítása (nagy, önálló projekt)
18. **Grafikus megjelenítés.**
    - Bal oldalon a bejövő, jobb oldalon a kimenő kábel.
    - A kábelköteg egy henger, amelyből a pászmák hengerei jönnek ki a pászma színével, azokból pedig vékony hengerekként a szálak a szál színével.
19. **Összecsukott pászmánál is látszódjanak a kötések**, a pászmához húzva.
20. **A kötés színe** a két szál színe közötti átmenet legyen.
21. **Egyszerűbb osztó:** egy bemeneti port bal oldalon, N kimeneti port jobb oldalon. A portokra bejövő és kimenő kábel is köthető, és az osztó kisebb lehet.
22. **Új azonosítók:** a kábel K-val kezdődjön (ma C), a passzív berendezés P-vel, az osztó S-sel. ⚠️ Ez a field3 mentést érinti: visszafelé kompatibilis betöltés és régi mintával regressziós teszt kell. Ütközik a központ mai `K` azonosítójával is, erről dönteni kell.
23. **A kötések spline-ként jelenjenek meg**, ne egyenes vonalként.
24. **Kötésbontás** egyszerűen, magán a kötés vonalán.
25. **Kompaktabb megjelenítés** a mostani széles szállisták helyett.

### H) Későbbi észrevételek (2026-12-18, a 3. szakasz után)
26. **Elakadás tárgyon séta közben.** Ha a szerelő nekimegy egy tárgynak, csak a tárgyra merőlegesen elmozdulva indul újra. Az ütközés csúsztasson a tárgy mentén: a mozgás tárgyirányú részét kell elhagyni, a tárgy menti részét megtartani (src/loop.js, `canMove`).
27. **Igénytelen autók a településen.** A parkoló autók mérete és formája nem megfelelő. A petike-a-parkban autómegoldását kell átvenni.
28. **Több élet a településen.** Több madár, csobogó víz a szökőkútban, hangok, közlekedő autók stb. A madarakat a petike-a-parkban megoldása szerint kell átvenni.
29. **Kisebb szerelőautó.** Ne legyen szélesebb az út egy sávjánál. Ez a vezetést, az ütközést és a raktér közelségét is érinti, a böngészőtesztek méreteit is igazítani kell.
30. **Vibráló geometriai illesztések**, például a rámpáknál: egymásra eső felületek (z-fighting). Az érintett kockákat kissé el kell tolni vagy át kell fedetlenné tenni.
31. **Az oszlop azonosítója nem vált zöldre.** Aknából oszlopra kötött kábelnél az elkészült szálkötés után is marad az oszlop címkéjének régi színe. Hibakeresés: a címke színe hogyan számolja a folytonosságot az akna–oszlop (levezetéses) kapcsolatnál. A javításhoz pozitív és elutasított teszteset kell.
32. **Oszlopról társasházra nem köthető kábel.** A játék nem engedi. Hibakeresés: szabály tiltja-e (pl. a kézben lévő kábel kevesebb szálú, mint a lakásszám, vagy a társasház csak földalatti bekötést fogad), vagy hibás a feltétel. Ha szabály, a játéknak meg kell mondania az okát; ha hiba, javítani kell pozitív és elutasított tesztesettel.

## 3. Javaslatok a nyitott pontokra

(A döntések megszülettek: a központ azonosítója KP, a kábel K, az osztó S, a doboz P; a futás Shift; a kábelválasztó az E-re nyílik, ha többféle kábel van az inventoriban.)

- **Kábeltípus választása (15.):** az E az utoljára használt kábeltípust veszi elő. Ha abból nincs, vagy ez az első kábel, megnyílik egy gyors választó a kábeltípusokkal (számbillentyűvel vagy dupla kattintással). Egy billentyűvel (pl. Q vagy görgő a kézben) a típus lehelyezés közben is váltható. Így a gyakori eset egy gombnyomás marad.
- **Futás (2.):** Shift, a gyaloglás kb. kétszeresével. Autóban nincs hatása.
- **Új azonosítók (22.):** a központ legyen „KP”, vagy maradjon „K”, és a kábel kapjon más betűt (pl. „KB”). Ezt neked kell eldöntened.

## 4. Ütemterv

Minden szakasz külön `feature/<név>` ágon készül, a develop-ból. Mindegyik a szokásos úton megy: rövid egyeztetés, terv, megvalósítás tesztekkel, átnézés, kézi próba, majd olvasztás a kérésedre.

| # | Szakasz (ág) | Tartalom | Méret | Függ |
|---|---|---|---|---|
| 1 | `feature/apro-javitasok` | gitignore (1.), aura (A1), vékonyabb oszlopok (D9), passzív doboz az oszlop oldalán (D10) | kicsi | – |
| 2 | `feature/mozgas` | futás (A2), vastagabb karakter (A3), takarás pontosítása (A4) | közepes | – |
| 3 | `feature/latvany` | árnyékok (B5), felhők (B6) | közepes | 1 (a doboz helye), 2 (modellek) |
| 4 | `feature/kepernyok` | X gomb és ragadós fejléc (C7), új súgó (C8) | közepes | – (a súgó szövege a 6. után még frissül) |
| 5 | `feature/inventori` | grafikus inventori, slotok, dupla kattintás, húzás (E11–13) | nagy | 4 (panelkeret) |
| 6 | `feature/kabel-lehelyezes` | helyzetfüggő E (F14), kábelválasztás (F15), akna–ház cső és doboz (F16), irányjel az aknán (F17) | közepes | 5 |
| 7 | `feature/szalkotes` | a tálca grafikus átalakítása, egyszerű osztó, spline kötések, bontás, új azonosítók és mentés-átalakítás (G18–25) | nagy | 4, 5 (azonosítók és tárgyrajzok közösek) |
| 8 | `feature/csuszas` | csúszás a tárgyak mentén (H26), vibráló illesztések (H30), az oszlopcímke színe akna–oszlop kötésnél (H31), oszlop–társasház kábel (H32) | kicsi | – |
| 9 | `feature/jarmuvek` | autók a petike mintájára (H27), kisebb szerelőautó a sávszélességhez (H29) | közepes | – |
| 10 | `feature/elet` | madarak a petike mintájára, szökőkút vize, hangok, közlekedő autók (H28) | közepes–nagy | 9 (az autómodellek) |

**Állapot (2026-12-19, develop `4261b18`):** az 1–10. szakasz kész és a develop-ba olvadt; a 7. szakasz két részben (7a grafikus tálca, 7b új azonosítók K/S/P/KP és mentés-átalakítás). A 3. szakasz a petike minőségi szintjeit is átvette (quality.js); a felhők izometrikusan nem látszanak. Nyitott: a 8. szakaszból a H31 és a H32, mert egyik sem volt előidézhető; a javításhoz a játék üzenete vagy képernyőkép kell. A develop nincs pusholva és a main-be sem olvadt.

**Ismert apróságok:** két közlekedő autó a kereszteződésben keresztirányban áthaladhat egymáson; néhány parkoló autó nem pontosan a felfestett hely közepén áll. Kézzel nem próbált: a hangok hallható része, a klasszikus település akna–ház csöve, a kábelválasztó, mobil/érintés.

**Az új szakaszok helye:** a 8. kicsi és bosszantó hibákat javít, ezért a 4. elé javasolt. A 9–10. a 4–7.-től független, bármikor jöhet; a 10. a 9. autómodelljeire épül.

**Miért ebben a sorrendben?**
- Az 1–2. szakasz gyors, látható javulás, és nem függ semmitől.
- A 3. szakasz árnyékai a végleges oszlop-, doboz- és karakterformákra épülnek.
- Az inventori (5.) előtt kell az egységes panelkeret (4.), és rá épül a kábelválasztás (6.).
- A szálkötés (7.) a legnagyobb és a legkockázatosabb, mert a mentést is érinti. Utoljára jön, amikor az azonosítók és a tárgyrajzok már az inventoriban kiforrtak.
- A 4. és a 2. szakasz egymástól függetlenül, párhuzamosan is futhat külön munkamenetben.

## 5. Kérdések a felhasználónak (a szakaszok indulása előtt)

Mind megválaszolva; a válaszok: G22 → KP; H28 → madár, víz, autók, léptek, N némítás és hangerő a menüben. A többi a szakaszok egyeztetésén dőlt el.

1. **A4:** hol tapasztalod, hogy egy tárgy akkor is áttetsző, amikor nem takarja a karaktert? Melyik nézetben, és milyen tárgynál?
2. **G22:** milyen azonosítót kapjon a központ, ha a kábel K-betűs lesz?
3. **B5:** az árnyék csak a szereplőkre, járművekre és épületekre kell, vagy a fákra és a kábelekre is? Ez a teljesítményen múlik.
4. **C8:** a petike súgójának mely jellemzőit szeretnéd átvenni: lapokat, billentyűképeket, kereshetőséget?
5. **H28:** milyen hangok legyenek (madár, víz, autók, lépések), és legyen-e hangerő vagy némítás? A böngésző csak az első kattintás után enged hangot.
