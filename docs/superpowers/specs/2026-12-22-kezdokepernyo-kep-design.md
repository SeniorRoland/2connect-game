# Kezdőképernyő képpel – rövid terv

## Cél és indok

A felhasználó szerint a kezdőképernyőn túl sok a kihasználatlan tér. Kompakt, jól átlátható, kicsit humoros nyitó képernyőt kér, a település felett elsuhanó szánkó képével (szemből, bal oldalról, 45 fokban lefelé nézve).

## Megközelítések

- **A – Képeslap (a felhasználó ezt választotta):** a kép kitölti a képernyőt, bal oldalt keskeny kártya. Nincs üres tér, a szán mindig látszik.
- **B – Kétosztatú kártya:** rendezett, de nagy képernyőn körben üres marad.
- **C – Fejléckép:** a kép alacsony, a rénszarvasok egy része lemarad.

## Döntések (a felhasználóval egyeztetve)

- Két kép: télen (`winterOn()`) a szán a havas település fölött, egyébként ugyanez a nézet zöld településsel, nappali fényben, szán nélkül.
- Humor: egy szlogen a cím alatt és egy-egy félmondat a szintkártyákon. A szint neve, a házszám és a tartalék kiírva marad.

## Megvalósítási döntések

- A képet a játék saját motorja rendereli (`tools/start-image/render.mjs`, `npm run start-image`), rögzített véletlennel. Kimenet: `public/images/start-winter.webp` és `start-summer.webp`, 1920×1080, egyenként legfeljebb 400 KB.
- A kép egy állandó `<img alt="">` a `#start` rétegben, relatív címmel. Csak az éppen kellő tölt le. Ha nem tölt be, az éjszakai égbolt marad a háttér.
- A „Folytatás” kártya egyetlen nagy sárga gomb lett.
- Asztali méretben a kártya sosem magasabb a képernyőnél: a hosszú eredménylista a kártyán belül görög. Mobilon a kép felül van, a kártya alatta, és az oldal görög. Fekvő mobilon a kártya kéthasábos.
- Nem cél: élő 3D háttér, mozgó szán, a mentés vagy az eredmények szerkezetének változtatása.

## Lépések

1. Egységtesztek: feliratok, képválasztás, képméret. Aztán `start.js`.
2. Böngészőteszt: elrendezés négy méretben, kontraszt, hiányzó kép. Aztán `style.css`.
3. Képszkript és képek.
4. Kézi próba képekkel, dokumentáció.
