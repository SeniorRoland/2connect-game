# Téli részletek, egérikon, térkép, KP – rövid terv

## Cél

A karácsonyi téma (`winterOn()`) kidolgozottabb lesz, és néhány általános
javítás is bekerül. A nyári pálya csak az egérikon, a térkép és a KP előtti fa
miatt változik.

## Döntések

1. **Egérikon** (src/keyicons.js, style.css): a műveletnek megfelelő gomb a
   rajz színével kitöltve. Görgő: a középső gomb helyén kitöltött görgő,
   fölötte és alatta egy-egy kis nyíllal. Húzás („… gombbal húzva”): a kitöltött
   gomb mellett négyirányú kis nyíl. Kattintás: csak a bal gomb kitöltve.
   Jobb gomb: a jobb fél kitöltve. Alsó sáv, H súgó és útmutató ugyanazt a
   `keyIcon`-t használja.
2. **Télapó** (src/sleigh.js, src/audio.js): a szán mögött izzó, elhalványuló
   részecskecsóva (a korábbi pályapontokból számolva, tiszta függvény). A repülés
   kezdetén egyszer lejátszódik a „Hohohó” (public/sounds/hohoho.ogg,
   BigSoundBank #2077, Joseph Sardin, CC0), a szintetizált csengővel együtt.
   A fájl relatív úton, helyből töltődik; ha nem tölthető be, csak a csengő szól.
   A forrást és a licencet a README rögzíti.
3. **Hullócsillag** (src/stars.js): amikor a csillagok látszanak, determinisztikus
   menetrend szerint 1–3 percenként egy 1 s alatt áthúzó, elhalványuló csík.
4. **Térkép (M)**: jobb felső sarokban jelmagyarázat (KP, oszlop, akna, ház
   jele; zöld/piros/szürke kábel; kék nyíl = szerelő; győzelem után a
   referenciaterv). Az alsó sávon ikonos gombformában csak az M (vissza) és
   győzelem után az R (referenciaterv).
5. **KP előtti fa**: a `treeAllowed` tiltja a fát a KP bejárata előtti sávban; a
   betöltéskori `cleanTrees` a meglévő mentésből is kiveszi. A mentés szerkezete
   nem változik.
6. **Szökőkút télen**: nincs víz és cseppek (galambok és vízhang sem), havas
   medence, égősor a peremen és az oszlopon, a tetején fenyőcsokor piros
   masnival; az égők este világítanak.
7. **Karácsonyfa**: sűrűbb, rétegzett ágszintek havas peremmel, gömbdíszek,
   a fán spirálban körbefutó fényfüzér (este villódzik), a csúcson a forgó „one”
   érme (a badge.js érméje).

## Elvetett utak

- Szintetizált „Hohohó”: a felhasználó a letöltött CC0 hangot választotta.
- A KP előtti fa kézi törlése a mentésből: a szabály-alapú tiltás a régi és új
  mentésre egyaránt működik, migráció nélkül.

## Ellenőrzés

Egységtesztek: egérikon-változatok, csóva- és hullócsillag-számítás,
`treeAllowed` a KP előtt (elutasított) és máshol (elfogadott), téli szökőkút
víz nélkül. `npm test`, `npm run build`, `npm run test:browser`; kézi próba
képpel a http://localhost:5173 címen.
