// A Glincs morgolódása: mit mond éppen és meddig. Mellékhatás nélküli; a
// feliratot a glincsui.js rajzolja. A mondatok helyzetenként a
// mutter-lines.json-ban vannak, rendes helyesírással; a raccsolást a lisp teszi
// hozzá. Egy helyzet mondatai kevert sorrendben fogynak el, és csak a teljes
// készlet után ismétlődnek.
import LINES from "./mutter-lines.json" with { type: "json" };
export { LINES };

// Ezek a helyzetek félbeszakítják a korábbi mondatot.
const URGENT = new Set(["chase", "driveChase", "dog", "watched", "treeSeen"]);
// Másodpercben: a felirat ideje a hosszával nő; utána rövid szünet.
export const PACE = { base: 1.8, letter: 0.05, gap: [1.2, 3.2], cut: 1.2 };
export const holdTime = (text) => PACE.base + text.length * PACE.letter;

// Milyen helyzetben van a Glincs. s: { ride, moving, run, crouch, tree, hid,
// chased, stars, outside, dog, notice, work, full, left }
export function moodOf(s) {
  if (s.ride) return s.chased ? "driveChase" : s.moving ? "drive" : "parked";
  if (s.tree) return s.hid ? "tree" : s.moving ? "treeWalk" : "treeSeen";
  if (s.chased) return "chase";
  if (s.dog) return "dog";
  if (s.stars) return s.outside ? "safe" : "hunted";
  if (s.notice > 0.1) return "watched";
  if (s.work) return s.work;
  if (s.crouch) return "sneak";
  if (s.moving && s.run) return "run";
  if (s.full) return "full";
  if (s.left <= 4) return "finish";
  return s.moving ? "walk" : "idle";
}
// Húzás megkevert készletből; új keverésnél sem jön kétszer ugyanaz egymás után.
export function drawLine(bags, mood, random = Math.random) {
  const bag = (bags[mood] ??= { rest: [], last: null });
  if (!bag.rest.length) {
    bag.rest = [...LINES[mood]];
    for (let i = bag.rest.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [bag.rest[i], bag.rest[j]] = [bag.rest[j], bag.rest[i]];
    }
    if (bag.rest.at(-1) == bag.last) bag.rest.reverse();
  }
  return (bag.last = bag.rest.pop());
}
// `bags` akciók között is megmarad, hogy újrakezdve se ismételjen.
export const freshMutter = (bags = {}) => ({
  bags,
  mood: "start",
  text: "",
  left: 0,
  gap: 0,
  age: 0,
});
// A Glincs raccsol: r helyett l-t mond (ezért Glincs a neve is).
export const lisp = (text) => text.replaceAll("r", "l").replaceAll("R", "L");
export function speak(m, mood, random = Math.random) {
  const text = lisp(drawLine(m.bags, mood, random));
  Object.assign(m, { mood, text, left: holdTime(text), gap: 0, age: 0 });
}
export function stepMutter(m, dt, mood, random = Math.random) {
  m.age += dt;
  if (m.text && URGENT.has(mood) && mood != m.mood && m.age > PACE.cut)
    return speak(m, mood, random);
  if (m.text) {
    m.left -= dt;
    if (m.left > 0) return;
    m.text = "";
    const [a, b] = PACE.gap;
    m.gap = a + random() * (b - a);
    return;
  }
  // új helyzetben hamarabb megszólal
  if (mood != m.mood) m.gap = Math.min(m.gap, 0.3);
  m.gap -= dt;
  if (m.gap <= 0) speak(m, mood, random);
}
