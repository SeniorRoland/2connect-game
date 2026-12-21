# Kezdőképernyő, eredmények, kompakt inventori, radiális menü – terv

Állapot: jóváhagyásra vár.

## Cél és indok

- A játék most mentés nélkül azonnal Normál pályát generál, és nincs belépési pont. A szintválasztás és a félbehagyott játék folytatása a kezdőképernyőre kerül.
- A befejezett játékok eredménye most elvész. Az eredményeket tárolni kell, hogy a játékos lássa a fejlődését.
- Az inventori nagy, egyszeres kattintásra nincs látható kijelölés, és a kézben lévő elem csak egy szövegsorban látszik.
- A hosszan nyomott E-re radiális, helyzetérzékeny menü kerül kipróbálásra. Ez gyors eszközváltást és helyzethez illő műveleteket ad.

## Célok

1. **Kezdőképernyő.** Akkor jelenik meg, ha nincs mentés, vagy az O menüben az „Új játék” gombot választják.
   - A település csak a szint választása után generálódik.
   - Háttér: az élő 3D éjszakai égbolt csillagokkal. Település még nincs.
   - Előtte egy áttetsző panel:
     - „2Connect” cím, fénylő optikai szál díszítéssel;
     - három szintkártya: név, házszám, tartalék anyag;
     - eredménytábla.
2. **Folytatás vagy új játék.** Ha van mentés és a játék még nem ért véget (`!g.won`), induláskor a kezdőképernyő a „Folytatás” kártyával nyílik. A kártyán a település, a szint, az x / N ház és az XP látszik.
   - Az új játék indítása megerősítést kér, mert felülírja a félbehagyott mentést.
   - Ha a mentés kész játék (`won`), az eddigi viselkedés marad: betölt, és a játékos tovább építhet.
3. **Eredmények.** Külön localStorage-kulcs: `2connect.eredmenyek`, a field3 mellett. Az utolsó 10 befejezett játékot tárolja.
   - Egy rekord: dátum, szint, település, XP, költség a referenciaterv %-ában, játékidő.
   - A táblán szintenként a legjobb (legkisebb költség %) kiemelve.
   - A rekord a győzelemkor egyszer íródik (`G.onWin`).
   - A játékidő új mező: `g.playMs`, csak a játék nézetben nő. Régi mentésnél hiányzik, ilyenkor az idő „–”.
4. **Kompakt inventori (I).**
   - Kisebb panel és slotok.
   - Egyszeres kattintás kijelöl, a kijelölés kerettel látszik.
   - A kézben lévő elem saját jelvényt kap (például „kézben” sarokcímke), és a fejlécben ikonnal is látszik.
   - Dupla kattintás kézbe veszi és bezárja a panelt.
5. **Radiális menü a hosszan nyomott E-re.** Kiegészíti az I inventorit, nem váltja ki.
   - Rövid E (300 ms-nál rövidebb nyomás): a mostani E művelet, a felengedéskor fut.
   - Hosszan tartott E: a gyűrű megnyílik. Cikkei:
     - a választható kábelek (pászma×szálszám, darabszám);
     - a kötődoboz;
     - „Kéz üres”;
     - a helyzettől függő funkciók, csak ha végrehajthatók: pont kezelése, kötéstálca, kábel törlése (a pont kábellistájára visz), kötődoboz leszerelése (megerősítéssel), kábellehelyezés megszakítása.
   - Navigálás:
     - egérrel: a kurzor iránya a gyűrű közepéhez képest. FPS-ben rögzített egérnél a mozgás (movementX/Y) összegzett vektora; egy holt zónán belül nincs kijelölés.
     - billentyűvel: W/A/S/D. A W/S az előző és a következő cikkre lép, az A/D balra és jobbra (óramutató szerint).
   - Választás: kattintás vagy az E újbóli megnyomása. Esc bezárja.
   - A gyűrű nyitva tartása alatt a szerelő nem mozog, és a kamera nem fordul.
6. **Súgó, HUD és dokumentáció.** A H menü, a lábléc (E rövid / E hosszan), a kézikönyv (O menü), a JATEK.md, az ARCHITEKTURA.md és a FEJLESZTES.md frissül.

## Nem célok

- Online ranglista, más böngészők eredményeinek szinkronizálása.
- Az I inventori megszüntetése.
- A raktér (autó) képernyő átalakítása, a kompaktabb slotméreten kívül.
- Gamepad-támogatás.

## Anti-célok

- Felülírt vagy elrontott régi field3 mentés. A field3 szerkezete csak a `g.playMs` mezővel bővül, ami opcionális.
- A rövid E ne késsen érezhetően: a küszöb 300 ms, és a rövid nyomás a felengedéskor azonnal fut.
- Mentés nélküli induláskor ne generálódjon település a háttérben.
- A gyűrű ne nyíljon meg rövid E-re, és ne mozgassa a szereplőt.

## Megközelítések

- **A) Kezdőképernyő DOM-panelként az élő 3D égbolt felett (választott).**
  - A renderer és az égbolt már a betöltés előtt fut.
  - A ciklus `G.view == "start"` állapotban kihagyja a játéklogikát és a település rajzát.
  - Olcsó, és illik a játékhoz.
- **B) Statikus CSS-grafika.** Egyszerűbb, de nem élő. Elvetve, mert a felhasználó az élő hátteret választotta.
- **C) Külön HTML-oldal.** Kettéosztaná a belépési pontot és a mentéskezelést. Elvetve.

Radiális menü:
- **A) Saját DOM/SVG réteg a hud fölött (választott).** A panelrendszertől (aside) független, így FPS-ben nem oldja a rögzítést.
- **B) Az aside panelben.** Ez megszüntetné a Pointer Lockot, és a gyűrű nem lenne „gyors”. Elvetve.

## Ágak és sorrend

1. `feature/kezdokepernyo`: kezdőképernyő, folytatás vagy új játék, eredmények.
2. `feature/inventori-kompakt`: az előzőből indul.
3. `feature/radialis-menu`: az előzőből indul.

Mindegyik teszt-első. Merge, push és kiadás csak külön kérésre.

## Az építőre bízva

- A pontos méretek, színek és animációk.
- A logikai függvények elosztása:
  - új modul `src/start.js` (kezdőképernyő és eredmények, tiszta függvényekkel: `recordResult`, `bestByLevel`, `resumeInfo`);
  - új modul `src/radial.js` (cikklista: `radialItems(állapot)`, szögből index: `sectorAt`).
- A cikkek sorrendje: a kábelek a felső ívben, a funkciók az alsóban.
