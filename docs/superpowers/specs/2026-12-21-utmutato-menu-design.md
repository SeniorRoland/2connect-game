# Útmutató, O menü, betűtípus és favicon – rövid terv

**Cél:** az O menü hosszú szövege helyett tömör Útmutató saját ikonnal; a menü csak a beállításoké. A felület a testvérprojekt (Petike a parkban) betűtípusát kapja, a játék saját ikont.

**Nem cél:** a játékmenet, a mentés (field3) vagy a canvasra rajzolt HUD-feliratok változtatása; a Bangers címbetű átvétele.

**Megkötések:** CDN és háttérszolgáltatás nélkül; relatív hivatkozású, többfájlos dist; `btn()` + `data-action`, új műveletek az `actions` térképben; magyar felület.

## Megközelítések

1. **Új `src/guide.js` modul, U billentyű, ikonsor-gomb** – *választott.* A tartalom mellékhatás nélküli adat (`guideSections()`), tesztelhető; a megjelenítés a meglévő `panel()`.
2. Az útmutató a menü egyik füle – elvetve: a kérés külön képernyőt és saját gombot kér.
3. Az útmutató a H súgó kibővítése – elvetve: a súgó helyzetfüggő, az útmutató állandó összefoglaló.

## Döntések

- **Útmutató:** panel „Útmutató” címmel; „A cél” (2–3 mondat), „Így működik” (5 lépés), „Irányítás” csoportosított táblázat a `keyIcon` ikonjaival (mozgás, kezelés, nézet, egyéb). Nyitja: U billentyű és a jobb felső ikonsor könyv ikonja (a súgó előtt), `guide` művelet.
- **O menü:** hangerő-csúszka, téma három opciógombbal (Automatikus · Mindig karácsony · Soha; az aktív kiemelve, `aria-pressed`), „Új játék…”, „Bezárás”. A `setTheme` művelet marad, gombról hívva.
- **Súgó (H):** új sor „U – útmutató”; az O leírása „menü: hang, téma, új játék”.
- **Betűtípus:** `@fontsource/patrick-hand` 5.3.0 (OFL-1.1, a Petike-vel egyező verzió) a HTML-felület alapja (`body`); a Vite helyben csomagolja.
- **Favicon:** az „A” vázlat (osztó: egy szál két ágra bomlik, sötétkék alapon zöld szál, sárga fénypont) `public/favicon.svg`-ként, mellé 32 px-es PNG; `index.html`-ben relatív hivatkozás.
- **Ágak:** `feature/utmutato-menu` (útmutató, menü), utána `feature/betutipus-ikon` (betű, ikon) a develop-ból; merge, push csak kérésre.

## A kivitelezőre bízva

Az útmutató pontos megfogalmazása, a stílus részletei, a betűméret finomhangolása, ha a Patrick Hand kisebbnek hat.
