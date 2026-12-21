# Téli csomag: Esc-rögzítés, fák, izzók, szán, ikonos gombsáv – terv

## Cél

A decemberi változat hangulatának gazdagítása (több és szebb fa, főtéri tömeg,
izzók a légkábeleken, télapó-szán), és a kezelés simábbá tétele (Esc után nem
vész el az egérrögzítés; ikonok a billentyűnevek helyett).

## Döntések (a felhasználóval egyeztetve)

- **Esc:** csak a panelt zárja; FPS-ben a rögzítés magától visszaáll, mint a
  kattintásos bezárásnál. Rögzített egérnél az Esc továbbra is feloldás.
- **Izzók:** színes (piros, sárga, zöld, kék váltakozva), sűrű (kb. 30 cm-enként
  a légkábel ívén), csak téli témában; jel nélkül sötét, egyszínű szemek.
- **Szán:** csak téli témában, kb. 4 percenként (kis véletlen szórással),
  15–20 mp-es átrepülés a település fölött; télapó a szánon, két rénszarvas.
- **Ikonok:** alsó sávban és a H súgóban is. Egyszerű billentyű: sapka a
  betűvel; nyomva tartás: betű körül balról jobbra futó, nem záródó nyíl; egér:
  három gomb (bal, jobb, középső), a használt gomb telített.
- **Fák:** több fa (sűrűbb fasor és kertek), különböző méretű fenyők, egy igazán
  nagy fenyő; részletesebb lomb és törzs.
- **Járókelők:** több a főtéren, főleg télen.

## Megközelítések

- **Esc:** (a) az Esc-nél megőrizni a visszakérési szándékot, és a
  `userActivation` nélküli újrarögzítést engedni, ha a rögzítést a játék oldotta
  fel `exitPointerLock()`-kal (a Pointer Lock szabvány ezt aktiválás nélkül is
  engedi) – **választott**; (b) körös tartalék vezérlés – a CLAUDE.md tiltja;
  (c) „kattints a folytatáshoz” felirat – nem oldja meg a kérést.
- **Fák a mentésben:** (a) `G.g.trees` elemeinek opcionális 4. mezője a fajta,
  `treeLayout: 2` a régi mentést kiegészíti, a meglévő fák maradnak –
  **választott**; (b) a fák nem kerülnek a mentésbe, betöltéskor generálódnak –
  a régi mentés fáit átrendezné.
- **Ikonok:** (a) inline SVG-t adó közös függvény (`keyIcon`) az alsó sávnak és a
  súgónak – **választott**; (b) képfájlok – fölösleges letöltés és nehezebb
  méretezés.
- **Izzók és szán:** a meglévő voxel/kocka renderelővel, a winterOn() alatt
  (új GLB nem kell; a szán kockákból épül, mint a karácsonyfa).

## Ágak

`feature/esc-rogzites` → `feature/fak-fenyok` → `feature/teli-izzok-szan` →
`feature/ikonos-gombsav`, mindegyik az előzőből; a develop-ba olvasztás, push és
kiadás csak kérésre.

## Az építőre bízva

Pontos fa- és figuraszámok (teljesítmény szerint, az egyszerűbb grafikában
kevesebb), a nagy fenyő helye (főtér vagy park, szabad telken), a szán útvonala
és magassága, az ikonok pontos rajza.
