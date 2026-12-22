// Légkábel-korlát: a légkábel (oszlop–oszlop, központ–oszlop, oszlop–ház)
// hossza szintenként korlátos, a föld alatti (legalább egyik végén akna)
// kábelé nem. A korlát a játékkal együtt mentett `span`; a régi mentésekben
// nincs, azoknál minden hossz megengedett. Tiszta függvények, import nélkül.
const METRES = 5.5; // egy pályaegység méterben, csak a kijelzéshez

export const metres = (units) => units * METRES;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const aerial = (a, b) => a.t != "A" && b.t != "A";
export const fits = (span, a, b) =>
  !span || !aerial(a, b) || distance(a, b) <= span + 1e-9;
// A távolság felfelé kerekítve, hogy a túl hosszú ne látsszon a korláttal egyenlőnek.
export const metresUp = (units) => Math.ceil(metres(units) - 1e-6);
