# 3D szálkötés (14. szakasz, I38) – terv

## Cél és indok

A kötődoboz tálcája ma lapos, HTML/SVG-s lista. A kérés: a szálkötés legyen kézzelfogható, terepi munkának ható, térben kirendezett bekötés. Bal oldalon látszik a bejövő kábel, a megblankolt köpenyből kibújnak a színes pászmák, azokból a színes szálak; jobb oldalon ugyanígy a kimenő kábel. Az osztó térbeli test, bal oldalán egy bemeneti port, jobb oldalán N kimeneti port. A kötések hajlított (spline-szerű) szálak.

A felhasználó döntései:
- A 3D-s tálca **a panelben** jelenik meg, saját kis jelenetként (nem a játéktérben).
- A kötés **kattintással** készül, mint ma (szál → szál vagy port).
- A mai 2D-s tálca **megmarad**; a panel fejlécében kapcsolóval lehet a 2D és a 3D nézet között váltani.
- Megvalósítás: **saját kis Three.js vászon a panelben** (A változat).

## Célok

- 3D nézet ugyanarra a dobozra és ugyanazokra a kötésekre, mint a 2D nézet; a két nézet bármikor váltható, és a választást a böngésző megjegyzi (a field3 mentéstől külön, pl. `2connect.talca`).
- Bal oldalon a kiválasztott bejövő kábel, jobb oldalon a kiválasztott kimenő kábel (a mai `trayState` left/right választása; a kábelválasztó a jelenet fölött marad).
- Kábel: szürke köpenyhenger, a blankolt végén kilépő pászmacsövek (a pászma színe, `paszmaColor`), a csövekből kilépő szálak (a szál színe, `fiberColor`), legyezőszerűen, olvashatóan kirendezve. Ugyanez tükrözve jobbra.
- Osztó: kis doboz (a típus és arány felirattal, pl. „PLC 1:4”), balra 1 bemeneti port, jobbra N kimeneti port; az osztók a két kábel közé, szintenként rendezve.
- Kötés: hajlított szál (CatmullRom vagy köbös Bézier cső) a két vég között, a kötés színátmenetével vagy a forrás szál színével.
- Kattintás: a szálvég (és a port) kiemelődik egér alatt; kattintásra a mai `trayPort(f, side)` logika fut (első kattintás kijelöl, második köt). A kötésre kattintva bontás (`trayRemoveLink`). A vágás (`trayCut`) a kijelölt szálvégre a mai gombbal vagy jobb gombbal.
- A szál állapota (szabad, kötött, vágott; `trayFiberStatus`) a 3D-ben is látszik: a kötött szálvég kötéssel, a vágott szálvég sötét véggel, a szabad szálvég világos kerek véggel (a tervező döntése).
- Kamera: enyhén felülről, egérrel korlátozottan forgatható (görgővel nagyítás, húzással néhány fokos döntés/forgatás), dupla kattintás vagy gomb alaphelyzetbe.
- A pászmák a 3D nézetben is összecsukhatók (a mai `n.tray.collapsed`); összecsukva a pászmacső vége zárt, a szálak nem látszanak, a hozzá futó kötés a cső végéhez fut (mint a 2D-ben a `.folded`).
- A jelenet alatt maradnak a mai eszközök: szűrő, 1:1, csere, visszavonás, alaphelyzet, osztó felszerelése, táblázat.

## Nem cél

- A kötési szabályok, a jelterjedés és a field3 mentés nem változik (mentés-átalakítás nem kell).
- A tálca nem kerül a játéktérbe; nincs húzásos kötés.
- A 2D nézet nem változik (csak a kapcsoló kerül a fejlécbe).

## Anti-cél

- Ne legyen olvashatatlan szálgubanc: 48 szálnál is legyen követhető (összecsukás, kiemelés, kirendezés).
- Ne lassítsa a játékot: a 3D vászon csak nyitott tálcánál él, bezáráskor megszűnik (renderer, geometriák, anyagok felszabadítása).
- Ne törje a meglévő 2D-s tálca böngészőtesztjeit.

## Megközelítések

- **A) Saját kis Three.js vászon a panelben (választott).** Valódi hengerek és csövek, Raycaster a kattintáshoz, a játék fő rajzolásától független; nyitva egy második WebGL-környezet él, de közben a játék szünetel.
- B) A fő renderer rajzolja a panel helyére (scissor/viewport). Nincs második környezet, de összefonódik a játék rajzolásával (kamera, takarás, minőségi szintek), és a panel görgetése bonyolítja.
- C) Ál-3D HTML/SVG perspektívával. Olcsó, de nem lesz igazi kábel és szál.

## Felépítés (a felhasználó által nem eldöntött részek, a tervező javaslata)

- `src/tray3dlayout.js` (mellékhatás nélkül, Node-ból tesztelhető): a tálca állapotából (bal/jobb kábel szálai, pászmák, összecsukás, osztók, kötések) kiszámolja a szálvégek, portok és pászmacsövek helyét és a kötések vezérlőpontjait. Determinisztikus, ütközésmentes kirendezés.
- `src/tray3d.js`: a Three.js jelenet felépítése a layoutból, a kamera kezelése, a kiemelés és a kattintás (Raycaster → szálazonosító / port / kötésindex), a felszabadítás. A kattintás a meglévő tray.js műveleteit hívja, majd újrarajzol.
- tray.js: a panel fejlécében a 2D/3D kapcsoló (data-action, az actions térképben), a 3D nézetben a lista helyett egy konténer, amelybe a tray3d.js rajzol; a művelet utáni újrarajzolás mindkét nézetben.
- A böngésző korlátozása: ha a WebGL nem érhető el, a 3D kapcsoló letiltott, a 2D marad.

## Tesztek

- Node: a layout kiszámítása (szálvégek száma, sorrend és szín a szabvány szerint, összecsukott pászma, osztó portjainak száma és helye, kötések végpontjai, nincs átfedés két szálvég között).
- Böngésző: kapcsolás 2D ↔ 3D (megjegyezve), a 3D-ben kattintással kötés két szálvég között és a kötésre kattintva bontás (visszavonással), osztó portjának kötése, bezáráskor a WebGL-környezet felszabadítása; a meglévő 2D-s tálcatesztek változatlanul futnak.
- Kézi próba: olvashatóság 12 és 48 szálas kábellel, osztóval; forgatás, nagyítás, kiemelés.

## A tervezőre bízott részek

A pontos geometria (köpeny- és csőátmérők, legyező szöge, szálhossz), a megvilágítás, a kamera korlátai, a kiemelés módja és a feliratok (kábel, pászma, osztó) elhelyezése – a fenti olvashatósági és teljesítménycélok szerint.
