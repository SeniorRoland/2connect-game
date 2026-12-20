# Nehézségi szintek, referenciaterv, játékvége – terv

Állapot: tervezet, jóváhagyásra vár. Megvalósítás csak külön kérésre.

## Cél és indok

Most a játéknak nincs íve és vége: a haladás csak XP-ben és „x / N ház”-ban látszik. A cél:

- induláskor nehézséget lehet választani;
- a pálya a választott nehézségből készül;
- a játék akkor ér véget, ha minden ház minden lakása jelet kap;
- a hatékony építés kézzelfogható: a játék ismer egy jó tervet, és a végén ehhez lehet mérni.

## Célok

1. **Nehézségválasztás.** Új játéknál három szint közül lehet választani: Könnyű, Normál, Nehéz. A pálya ebből generálódik.
2. **Referenciaterv.** Pályageneráláskor a játék kiszámol egy jó, de nem bizonyítottan optimális bekötési tervet. A terv megadja, hány kábeldob kell típusonként, hány kötődoboz, és hány osztó méret szerint.
3. **Kezdőkészlet.** A kezdőkészlet a referenciaterv, plusz a szinthez tartozó tartalék.
4. **Győzelem.** Akkor van győzelem, ha minden H aktív. Ekkor megjelenik a győzelmi képernyő, és a referenciaterv megtekinthető.
5. **Tipp.** Ha a megmaradt anyag nem elég a referenciaterv szerinti befejezéshez, a játék tippet ad, de a sémát nem fedi fel.

## Nem célok

- Bizonyítottan optimális megoldás. Ez Steiner-fa jellegű, NP-nehéz feladat.
- Új hálózati szabály, kábelhossz-korlát vagy csillapításszámítás.
- Pontozási ranglista, időmérés, mint versenyelem.
- Egyedi házszám választása. A mostani számmező (menu.js `#count`) helyére a nehézség lép.

## Anti-célok

Ezek esetén kudarc a funkció, még ha technikailag működik is:

- Olyan referenciaterv, amely a valós szabálymotorral nem építhető meg: nem aktivál minden házat, vagy a raktárban nincs elég anyag hozzá.
- Olyan tipp, amely gyakorlatilag felfedi a teljes sémát.
- Elrontott régi mentés, vagy éles mentés használata teszteléshez.
- Lassú indulás. A tervszámolás 20 háznál legfeljebb ~100 ms lehet.

## Kiinduló tények a kódból

- **Kábel.** Egy él egy kábeldobot fogyaszt a hosszától függetlenül. Kábelhossz-korlát nincs.
- **Engedett végpontpárok.** `KO OO OA AO AA OH AH` (equipment.js). Minden pontba legfeljebb egy kábel fut be, a hálózat tehát fa a KP gyökérrel.
- **Kábeltípusok.** 1×1, 1×4, 2×6 és 4×6, vagyis 1, 4, 12 és 24 szál. A ház bekötőkábele legalább a lakásszámnyi szálat tartalmazza. Az 1–N. szál az 1–N. lakásé (network.js `apartmentFibers`).
- **Kötődoboz.** Szálkötéshez kötődoboz kell az O vagy A ponton. A házon a lakáselosztó doboz automatikus, nem fogyaszt kötődobozt.
- **Osztó.** PLC vagy FBT, mérete 1:2, 1:4 vagy 1:8. Egy dobozon belül legfeljebb 2 szint lehet. Dobozok között az osztók láncolhatók. A PLC és az FBT optikailag azonos.
- **Költség.** Az XP költségképlete (network.js `awardConnections`):
  - kábel: hossz × [1, 1,3, 1,8, 2,4];
  - doboz: 0,8;
  - osztó: 0,6 + 0,2 × kimenetszám.
- **Bontás.** A kábel törlése visszaadja a dobot és az osztókat. Az anyag tehát visszanyerhető.

## Döntések (a felhasználóval egyeztetve)

| Kérdés | Döntés |
|---|---|
| Mit jelent az „optimális”? | A legkisebb **XP-költség** a meglévő képlettel. Így a jó terv egyben a sok XP-t hozó terv. |
| Szintek | Lásd a táblázatot lent: 6 / 12 / 20 ház, a tartalék +30% / +15% / +5%. |
| Mikor jön a tipp? | **Hiánykor, gombra.** A szabályt lásd lent. |
| Régi mentések | **Szabad játék.** A nehézség hiányzik, a készlet érintetlen marad. A terv betöltéskor kiszámolódik, így a győzelem és a tervmegtekintés náluk is működik. Tipp nincs. |

### Szintek

| | Könnyű | Normál | Nehéz |
|---|---|---|---|
| Előfizetők | 6 | 12 | 20 |
| Összetétel | családi ház és legfeljebb 1 társasház, panelház nélkül | a mai `mix(count)` | a `mix` és +1 panelház (a családi ház rovására) |
| Telkek | típusonként a KP-hoz legközelebbi telkek | véletlen | véletlen (a típusok miatt minden szinten van előfizető) |
| Tartalék | +30% | +15% | +5% |

Az ütemterv írásakor kiderült, hogy az alaprajzon a telektípus és a szint össze van kötve. A családi házak mind a 2-es szinten állnak, a társasházak az 1-esen, a panelházak a 0-son, a KP-val együtt. A „KP szintje” szűrő ezért Könnyűn panelházat jelentene. Helyette Könnyűn típusonként a KP-hoz legközelebbi telkek az előfizetők, így az útvonal rövid. Nehézen a 3 típus miatt minden szinten van előfizető.

Tartalékszabály: `ceil(terv × (1 + p))`, a terv minden használt tételéből legalább +1 darab. Olyan típus is kerülhet a készletbe, amelyet a terv nem használ: ebből a szinttől függően 2 / 1 / 0 darab, hogy legyen választási lehetőség.

## A választott megközelítés

**Mohó heurisztika, utána helyi javítás.** Ez az új `src/planner.js` modul, tiszta logika, DOM és Three.js nélkül, így Node-tesztből importálható.

Mérlegelt és elvetett megoldások:

- **Pontos keresés** (egészértékű programozás vagy branch-and-bound). Lassú, nagy kódméretű, és nem fér bele a „háttérszolgáltatás nélkül, gyorsan induljon” elvbe.
- **Előre rajzolt tervek az alaprajzhoz.** Az előfizetők véletlen telkekre kerülnek, ezért kombinatorikusan sok terv kellene. Elvetve.

### Algoritmus (vázlat, a részletek a fejlesztőre bízva)

1. **Bekötés.** Minden H-hoz kiválasztom azt az O vagy A pontot, amelyre a bekötés költsége (hossz × súly) a legkisebb. A bekötőkábel a legkisebb, elég szálas típus.
2. **Gerinc.** A használt O és A pontokat Prim-szerű mohó eljárással kötöm a KP-fához az engedett párokon. Csak KO, OO, OA, AO és AA lehet, a KP-ból csak O-ba indulhat kábel. Köztes pontot is be lehet vonni, ha az olcsóbb.
3. **Szálszükséglet és osztók.** Alulról felfelé haladok. Minden pontnál a kimenő szálszükségletet (a lakások összegét) két módon lehet fedezni:
   - több bejövő szállal (vastagabb gerinckábellel);
   - osztóval: a bejövő szálat 1:2, 1:4 vagy 1:8 osztóval szorozzuk, egy dobozban legfeljebb 2 szinten.

   A kettő közül a kisebb költségűt választom, a feltöltendő kábeltípusok kapacitáskorlátjával. Minden kötést tartalmazó O vagy A ponton van 1 kötődoboz.
4. **Javítás.** Legfeljebb néhány kört futtatok, vagy időkorlátig: egy-egy házat másik pontra kötök át, vagy egy gerincpontot másik szülőhöz teszek, és a változást akkor tartom meg, ha csökken a költség.
5. **Kimenet.** A terv szerkezete:
   ```js
   {
     edges: [{ a, b, k }],
     splitters: { [nodeId]: [{ size, level }] },
     boxes: [nodeId],
     totals: { cables: [4], boxes, split: [3] },
     cost,
   }
   ```
   Kell hozzá egy `buildPlan(g, plan)` segédfüggvény is, amely a tervből szálkötéseket (`links`, `sp`) állít elő egy G.g-másolaton.

**Kötelező ellenőrzés tesztben:** a `buildPlan` után a meglévő `trace()` minden H-t aktívnak lát. A `totals` legfeljebb akkora, mint a kezdőkészlet.

## Tippszabály

A tipp jelzése akkor gyullad ki, ha mindhárom feltétel teljesül:

- van inaktív H;
- a **befejező terv** (lásd lent) valamelyik tételéből a raktér és az inventori együtt kevesebbet tartalmaz, mint amennyit a befejező terv kér;
- a játék nem nyert még.

A **befejező terv** a planner növekményes futása. A meglévő kábeleket és dobozokat adottnak veszi, a szabad szálakat felhasználja, és csak az inaktív házakhoz számol hiányzó anyagot.

Hogyan jelenik meg:

- A HUD-on „Kevés az anyag – Tipp (J)” jelzés látszik. A billentyű a megvalósításkor szabadon választható, a H menüben jelölve. A Tipp panelgomb a menüben is elérhető.
- Kábelbontás után újraszámol, és ha a hiány megszűnt, eltűnik.

A tipp tartalma:

- Anyagmérleg: a referenciaterv összesítője összevetve a játékos beépített anyagával, típusonként.
- Egy mondat a legnagyobb eltérésről. Például: „A referenciaterv 1:8 osztókkal dolgozik, te közvetlen szálakkal”. Vagy: „Két bekötésed 4×6-os kábel, ahol 1×4-es is elég.”
- Emlékeztető: a bontott kábel és osztó visszakerül a raktárba.

A tipp **nem** mutat helyszínt, élt vagy térképréteget.

## Győzelem és a terv megtekintése

- **Győzelmi képernyő.** A `trace()` után, amikor először lesz minden H aktív, egyszer megjelenik a győzelmi panel. A `G.g.won` rögzíti, hogy már megjelent. A panel tartalma:
  - a nehézség és az XP;
  - a játékos költsége a referenciaterv költségéhez viszonyítva, százalékban (lehet 100% alatti is, a terv csak referencia);
  - az anyagmérleg-táblázat;
  - gombok: „Referenciaterv a térképen”, „Új játék”, „Tovább építek”.
- **Térképréteg (M).** Győzelem után a térkép jelmagyarázatában ki-be kapcsolható a „Referenciaterv” réteg:
  - a terv élei szaggatott, típusszínű vonallal látszanak a játékos kábelei mellett;
  - a dobozos pontok jelölést kapnak;
  - az osztós pontok az osztók méretét mutatják.

  A réteg győzelem előtt nem érhető el. Szabad játékban (régi mentés) is csak győzelem után.

## Új játék és az első indulás

- A menü „Új játék” része a számmező helyett három gombot kap: `btn("Könnyű", "newGame", "easy")` stb., az actions.js `actions` térképében. Az új játék továbbra is felülírja a mentést, megerősítés a mostani módon.
- Az első indulás, mentés nélkül: a mostani `fresh(8)` helyett a Normál szint indul (a main.js-ben `fresh(8)` helyett `freshLevel("normal")`). Így nem kell induló választóképernyő, és az FPS-indulás és a Pointer Lock viselkedése nem változik. A menüben azonnal válthatsz szintet.
- A `fresh(count)` megmarad belső segédnek. A `freshLevel(level)` állítja be a házszámot, az összetételt, a telekszűrést, majd meghívja a plannert, és a készletet a `stockFor` helyett a tervből számolja. A `stockFor` a régi utakon (szabad játék) marad.

## Mentés (field3)

Új mezők a `G.g`-n, mind elhagyható:

- `difficulty`: `"easy" | "normal" | "hard"`; ha hiányzik, szabad játék;
- `plan`: a referenciaterv (fent leírt szerkezet);
- `won`: időbélyeg vagy hiányzik.

Betöltés: ha a `plan` hiányzik, a planner kiszámolja a betöltött csomópontokból. A készlet nem változik. Ez 2-es és 3-as geometriára is működik, mert a planner csak a `nodes` adatból és az engedett párokból dolgozik. Ha `won` nincs, de minden H aktív, nem ugrik fel utólag a győzelmi panel. Ehelyett a `won` csendben beállítódik, és a réteg elérhető.

Regressziós teszt egy régi (plan/difficulty nélküli) field3 mintával: betölthető, a készlet változatlan, a terv elkészül, és építhető.

## Érintett részek

- új `src/planner.js`, a main.js `window.__game` fogantyújába is;
- `src/town.js`: `freshLevel`, telekválasztás szintenként;
- `src/network.js`: győzelemfigyelés a `trace()` után, a `G.g.won` beállítása;
- `src/menu.js`, `src/actions.js`: nehézséggombok, Tipp és győzelmi panel műveletei;
- `src/map.js`: a referenciaterv-réteg;
- HUD: nehézség, tippjelzés;
- `src/help.js`: H menü;
- dokumentáció: `docs/JATEK.md` (új fejezet: Nehézség, győzelem, tipp), `docs/FEJLESZTES.md` (tesztmátrix).

## Tesztek

- **Planner, Node-ban.** Több véletlen maggal, szintenként: `buildPlan` + `trace()` mellett minden H aktív. A `totals` legfeljebb a kezdőkészlet, és minden használt tételből van legalább +1. A futásidő 20 háznál ~100 ms alatti.
- **Szintgenerálás.** A házszám, az összetétel és a telekválasztás (Könnyű: a KP-hoz legközelebbi telkek; Nehéz: minden szinten van előfizető).
- **Tippszabály.** Pozitív eset: elvont anyag, maradt inaktív ház, a jelzés kigyullad. Elutasított eset: elég anyag; minden ház aktív; bontás után a hiány megszűnik.
- **Győzelem.** Egyszer jelenik meg. Régi, már kész mentésnél nem ugrik fel.
- **Mentés.** Régi minta visszafelé kompatibilis, és az új mezők körbejárnak mentésen és betöltésen át.
- **Böngészőteszt.** Új játék Könnyű szinten, a győzelmi panel megjelenik, a réteg kapcsolható.

## A fejlesztőre bízva (az én döntéseim, módosíthatók)

- A tipp billentyűje, a panelek pontos szövege és elrendezése.
- A javítókörök száma, az időkorlát, a véletlen mag kezelése (Math.random marad, a teszt magot injektál).
- A Nehéz szint +1 panelházának pontos levezetése a `mix`-ből.
- A tartalék nem használt típusaiból adott 2 / 1 / 0 darab.
- A referenciaterv-réteg színei és vonalstílusa.
