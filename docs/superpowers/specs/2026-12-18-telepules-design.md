# A település újratervezése – terv

Ág: `feature/telepules` (a develop-ból). A develop-ba olvasztás és a push csak a felhasználó kérésére.

## Szándék

A szerelő munkaterülete hihető, városias település legyen, ahol a házak, az utak, a járművek, az oszlopok és a szereplők egymáshoz illenek. A mostani pálya egy 3×3-as utcarács kb. 60×60 m-es területen (±5,65 egység). A házak kb. fele akkorák, mint amihez a szereplők, az autó, az oszlopok és az állatok illenek. A felhasználó városrészeket kért: főtér, bevásárlóközpont, kertváros, lakótelep társasházakkal. Kért még arányos házakat, széles utakat járdákkal, zöld területeket a házak körül, és szintkülönbséget a városrészek között.

A bekötési munka is változatosabb legyen: családi ház, kisebb társasház és nagy lakótelepi panelház.

## Döntések (a felhasználóé)

- **Vegyes szerep.** A lakótelep panelházai bekötendő előfizetők. A főtér és a bevásárlóközpont díszlet. A kertváros családi házai és a belváros kisebb társasházai a mai módon köthetők be.
- **Teraszok rámpával.** A városrészek külön sík szinteken állnak. Köztük támfal, gyalogos lépcső és enyhe lejtésű, rámpás útszakasz az autónak.
- **Méret.** Kb. 30×30 egység (kb. 170×170 m). Gyalog kb. egy perc, autóval kb. 20 s átjutni rajta. Menet közben módosítható.
- **Kábelek a szintek között: csak a rajz igazodik, nincs új szabály.**
  - A légkábel két oszlop tetejét köti össze, bármely szintről; a belógás a két, eltérő magasságú oszloptetőhöz igazodik.
  - A föld alatti kábel a terepet követi a terepszint alatt; a támfalnál védőcsőben a fal síkján halad le vagy fel.
  - Minden ma építhető kábelezés továbbra is építhető: nincs hosszkorlát és nincs új elutasítási szabály.
- **Megközelítés: A.** Egy kézzel tervezett alaprajz adatként. Minden új játéknál véletlenszerű, hogy melyik épület bekötendő, mi a házak típusa, színe és lakásszáma, hol állnak a fák, és mi a település neve.

## Célok

1. **Új alaprajz négy városrésszel, három szinten.**
   - Felső terasz: kertváros, kanyargó utcák, családi házak nagy kertekkel, fasorok.
   - Középső szint: főtér (templom, szökőkút, padok, fák, burkolt tér), mellette a bevásárlóközpont parkolóval. A főtér környékén néhány kisebb (4–8 lakásos) belvárosi társasház.
   - Alsó szint: lakótelep 3–5 panelházzal, parkkal és játszótérrel. A központ (K) a település szélén, a főút mellett, a lakott résztől 2–3 oszlopköz (kb. 30–45 m) távolságra, oszlopsorral a lakótelep felé (a felhasználó jegyzetéből, jóváhagyva).
2. **Egységes lépték.** A szereplők, az autó és az oszlopok mérete marad (a szereplőknél `METER` = 0,18). Ehhez nőnek a házak és a járdák.
   - Egy szint 0,54 egység (≈ 3 m), az ajtó ≈ 0,40.
   - A családi ház alapterülete kb. 1,6×1,4 egység (≈ 9×8 m).
   - A panelház szintenként 0,54 magas.
   - Az út kétsávos, a fele ≈ 0,55. A járda mindkét oldalon ≈ 0,36 széles (≈ 2 m).
3. **Teraszok.**
   - A szintek magassága: alsó 0, középső 0,54, felső 1,08 egység.
   - A szintek határán kockás kő támfal áll.
   - Gyalogos lépcső és rámpás útszakasz köti össze őket. A rámpa lejtése legfeljebb kb. 1:6.
   - Támfalon át nem lehet sem gyalog, sem autóval átjutni; csak lépcsőn, rámpán vagy úton.
4. **Minden a terephez igazodik.**
   - A szerelő, a járókelők, az autó, az állatok, az oszlopok töve, az aknák, a kábelek (légkábel, oszlopi levezetés, föld alatti szakasz), a dobozok és a feliratok.
   - A kamera követése és az FPS szemmagasság (terepmagasság + a mai szemmagasság).
   - A takarás (áttetszőség) a magasabb szinten álló szerelőnél is működjön.
5. **Panelházak bekötése.**
   - A mai társasházszabály marad: szintenként két lakás, annyi különböző élő bekötőszál kell, ahány lakás.
   - A panelházak 4–10 szintesek, vagyis 8–20 lakásosak. A legnagyobb kábel (4×6, 24 szál) egy épületet ellát.
   - Ez nem új hálózati szabály, csak nagyobb lakásszám. A tesztekben a pozitív (20 lakás, elég szál) és az elutasított (kevés szál) esetet is le kell fedni.
6. **Minden telken épület áll.**
   - Az új játék „1–20 ház” választása azt adja meg, hány épület bekötendő előfizető (H csomópont).
   - A többi telek épülete díszletház: nem választható ki, nem köthető be, de takar és ütközik.
   - *Saját döntés, a terv átnézése után:* a lakótelep panelházai bekötendő típusú épületek, de hogy egy játékban előfizetők-e, azt a választott házszám dönti el, arányosan. 6 előfizetőnként kb. egy panelház (1–5 háznál egy sem), és már 4 háztól legyen egy belvárosi társasház, ahogy ma is. A nem előfizető panelházak díszletként állnak.
7. **Kezdőkészlet** *(saját döntés)*.
   - Az autó kábel-, doboz- és osztókészlete a választott előfizetőkhöz és lakásszámukhoz igazodik úgy, hogy a teljes bekötés kijöjjön belőle. A mai 30/22/18/14 kábel és 24 doboz az alsó határ.
   - Az XP-képlet változatlan. A nagyobb pályán a hosszabb kábelek miatt kisebb jutalom elfogadott, menet közben hangolható.
8. **Oszlopok és aknák** az alaprajz szerint, az utak mentén. Minden bekötendő épület elérhető legyen a központból a mai szabályokkal.
9. **Térkép (M).** A teljes pályát mutatja, a szinteket színárnyalattal, a támfalakat vonallal, a rámpákat és a lépcsőket jellel.
10. **Járókelők és állatok** az új járdákon közlekednek. Lépcsőn nem mennek, rámpán igen.
11. **Teljesítmény.** Csak a kamera környezetében levő épületek, fák és fű rajzolódnak ki. A képkockaidő nem nőhet érezhetően (legfeljebb kb. 20%-kal a mai pályához képest), és a példánykorlátot (16 000 kocka) nem lépheti át.

## Nem cél

- Méterre váltás a világban (`METER` → 1); az egység marad.
- Generált vagy többféle alaprajz (B és C út). Ha később kell változatosság, a C (tükrözés, változatok) ráépíthető.
- A főtér vagy a bevásárlóközpont bekötése, új hálózati eszköz vagy szabály (kábelhossz-korlát vagy a támfal keresztezésének tiltása sincs).
- Folyamatos domborzat vagy lejtős telkek.
- A régi mentések települését átalakítani.
- A gyaloglás sebességének újbóli hangolása (most 0,4 egység/s, a felhasználó jóváhagyta).

## Ellencélok (a hiba akkor is hiba, ha a kód „működik”)

- Elakadó autó, túl meredek vagy falba futó rámpa, lépcső, amelyen a szerelő nem tud felmenni.
- Lebegő vagy földbe süllyedt szereplő, autó, oszlop vagy akna a szintek határán vagy rámpán.
- Kábel, amely átvág a támfalon vagy a terasz alatt fut a levegőben.
- Bekötendő épület, amelyhez a központból nem lehet kábelt vezetni.
- Elromlott régi mentés: a régi település, kábelezés vagy házak megváltoznak a betöltéskor.
- Érezhetően lassabb képkockák.

## Megszorítások

- **Mentés.**
  - Az új település a mentésben `townGeometry: 3` jelzést kap.
  - Az 1-es és 2-es verziójú régi mentések pontosan úgy töltődnek be és rajzolódnak, mint ma: régi rács, régi házméret, sík talaj, ±5,65-ös határ.
  - Mindkét változatra regressziós teszt kell (régi minta betöltése után a csomópontok és a kábelek változatlanok, a régi rajzolás fut).
  - Az alaprajz statikus része (teraszok, utak, telkek, díszletek) a kódban él, nem a mentésben. A mentés csak a véletlen választásokat és a hálózatot tárolja: melyik telek bekötendő, a ház típusa, színe, lakásszáma, a fák, a név, a csomópontok és az élek.
- **Projektszabályok** (CLAUDE.md):
  - Mellékhatás csak `setup…` függvényben, a logikai modulok Node-tesztből importálhatók.
  - Új modul a `window.__game`-be.
  - A panelek DOM API-val.
  - A H menü, a HUD és a kézikönyv frissül, ha az irányítás változik. A lépcső és a rámpa nem új irányítás, de a kézikönyv a településről szóló részbe bekerül.
- Three.js 0.187.0, Vite 8, nincs új függőség.

## Megközelítések (a felhasználó az A-t választotta)

- **A) Egy kézzel tervezett alaprajz adatként, véletlen betöltéssel.**
  - Rögzített utcahálózat, teraszok, rámpák, lépcsők és városrészek.
  - Véletlenszerű: az előfizetők kiválasztása, a háztípusok, a színek, a fák és a név.
  - A teraszok és rámpák pontosan kitervezhetők és tesztelhetők; a városkép minden játékban ugyanaz.
- **B) Teljesen generált település.** Minden játék más, de a teraszok, rámpák és utak összeillesztése sok hibalehetőséggel jár, és a munka többszöröse.
- **C) Kitervezett darabok többféle összerakással.** Az A és a B között van. Később az A adatleírására ráépíthető.

## Ami a megvalósítóra marad

- **Az alaprajz pontos geometriája**, a fenti célok és méretek szerint:
  - utcák vonala, telkek, oszlop- és aknahelyek;
  - a díszletépületek formája (templom, szökőkút, bevásárlóközpont, parkoló autókkal, játszótér, padok);
  - a panelházak homlokzata (erkélysorok, lépcsőház).
- **A terepmagasság-függvény (`groundH(x, y)`)** és a támfal-ütközés felépítése. Javaslat: teraszpoligonok szinttel, a rámpák lineáris átmenettel.
- **A rajzolás közeli kiválogatása** (távolság a kamera nézőpontjától vagy a látómező szerint).
- **A régi és az új település kódjának elválasztása** (például `townGeometry` szerinti ág a rajzolásban és a határok ellenőrzésében).
- **A munka feladatokra bontása.** Javaslat:
  1. terepmagasság és alaprajz-adat
  2. új település létrehozása és mentés
  3. rajzolás és díszletek
  4. szereplők, autó, kábelek a terepen
  5. térkép, kiválogatás, teljesítmény
  6. dokumentáció és kézi próba
