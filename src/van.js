// A szerelőautó mérete és a hozzá kötött játékszabályok (mellékhatás nélkül).
// A modell (vehicle.js) eredeti méretei: 0,9 hosszú, 0,39 széles, a tükrökkel
// 0,485; a VAN_SCALE ezt kicsinyíti, hogy egy sávba (0,5 / 0,55) kényelmesen
// beférjen.
export const VAN_SCALE = 0.8;
const s = (v) => v * VAN_SCALE;
export const vanWidth = () => s(0.485);
export const VAN = {
  board: s(0.88), // beszállási távolság a közepétől
  nodeClear: s(0.62), // ház és központ kerülése vezetés közben
  probe: s(0.4), // ütközésvizsgálat az orrnál és a faránál
  half: [s(0.45), s(0.21)], // az ütközési téglalap félhossza és félszélessége
  frontMargin: s(0.24),
  wheelbase: s(0.58),
  exitSide: s(0.42), // kiszállás oldalt
  exitEnd: s(0.68), // kiszállás elöl, hátul
  relocate: s(0.62), // betöltéskor ennyire tolja el a szereplőt a háztól
  crowd: s(0.58), // a járókelők ennyire kerülik
  occlude: [s(0.43), s(0.48)],
  label: s(0.57),
  eye: s(0.38), // a vezető szemmagassága FPS-ben
  driver: [s(0.07), s(0.09)], // a vezetőülés helye a középhez képest
};
// A hátsó ajtó elérése: a furgon mögött (helyi koordinátában hátra), szűk
// oldalsávban.
export function rearZone(forward, sideways) {
  return (
    forward < s(-0.32) && forward > s(-1.05) && Math.abs(sideways) < s(0.55)
  );
}
