// Útmutató (U billentyű, jobb felső ikonsor): tömör összefoglaló a játék
// lényegéről, menetéről és a billentyűkről. A guideSections mellékhatás nélküli
// adat (tesztelhető); a guide a meglévő panelben jeleníti meg. A feliratok
// rögzítettek, nem felhasználói adatok.
import { G, ui } from "./state.js";
import { panel } from "./equipment.js";
import { keyIcon } from "./keyicons.js";

export function guideSections() {
  return [
    {
      title: "A cél",
      text: [
        "Terepszerelőként optikai hálózatot építesz a településen: a központtól (KP) oszlopokon és aknákon át juttatod el a jelet minden házhoz.",
        "Az első könnyű játékban egy kártya lépésről lépésre végigvezet az első ház bekötésén; később az O menüben kérheted.",
        "Minden ház bekötése után a költséged a referenciatervhez mérődik: minél kevesebb anyag, annál jobb.",
      ],
    },
    {
      title: "Így működik",
      steps: [
        "A szerelőautó nyitott rakteréből vegyél fel kábelt, kötődobozt és osztót (Shift + kattintás: az összes egyfajta, vagy Mindent felvesz).",
        "Kábelt a KP-tól oszlopig vagy aknáig húzol: E az egyik, E a másik végnél. Minden pontba egy kábel érkezhet, és csak a KP-ból vagy már betáplált pontból indulhat új. A légkábel hossza szintenként korlátos (44, 33 vagy 22 m), aknából vagy aknába bármilyen hosszú lehet.",
        "Az oszlopra vagy aknára kötődobozt szerelsz, a kötéstálcában (T) összekötöd a szálakat, osztót is tehetsz (1:2, 1:4 vagy 1:8, legfeljebb kettőt egymás után).",
        "A házhoz legalább annyi szálas kábel kell, ahány lakás van benne (N). A kábel 1–N. szála az 1–N. lakásé: a ház csak a megfelelő szálon érkező jellel él.",
        "Az M térkép mutatja, hol van jel, hol szakadás; a jelöléseit a jobb felső jelmagyarázat magyarázza. A térképen P-vel előre megrajzolhatod a nyomvonalat, és látod, elég-e hozzá az anyag. Kész pályán az O menüben hibajegyet kérhetsz: keresd meg a jel útján a hibát, és javítsd meg.",
      ],
    },
    {
      title: "Irányítás",
      groups: [
        {
          name: "Mozgás",
          keys: [
            ["W A S D", "járás (autóban gáz, fék, kormány)"],
            ["Shift", "futás"],
            ["F", "beszállás, kiszállás"],
          ],
        },
        {
          name: "Munka",
          keys: [
            ["E", "a közeli pont vagy tároló kezelése"],
            [
              "E nyomva",
              "gyorsmenü: jelölj ki egy elemet, kívül a funkciói nyílnak; elengedésre választ",
            ],
            ["Kattintás", "a kézben levő eszköz használata"],
            ["I", "inventori (kattintásra kézbe veszed)"],
            ["1 2 3 4 · 5 · 0", "kézbe: kábeltípus · kötődoboz · üres kéz"],
            ["T", "kötéstálca"],
            ["B", "hátsó ajtó"],
            ["X", "kábelhúzás megszakítása"],
          ],
        },
        {
          name: "Nézet",
          keys: [
            ["V", "izometrikus és belső nézet"],
            ["← →", "izometrikusan negyed fordulat"],
            ["Középső gombbal húzva", "szabad forgatás"],
            ["Görgő · + − Z", "nagyítás, Z: alaphelyzet"],
            ["M", "térkép"],
          ],
        },
        {
          name: "Egyéb",
          keys: [
            ["H", "helyzethez illő súgó"],
            ["U", "ez az útmutató"],
            ["O", "menü: hang, téma, hibajegy, mentés fájlba, új játék"],
            ["N", "némítás"],
            [
              "K",
              "teljes képernyő (Chrome-ban és Edge-ben a nyomva tartott Esc lép ki)",
            ],
            ["Esc", "panel bezárása, egér elengedése"],
          ],
        },
      ],
    },
  ];
}

export function guide() {
  G.view = "guide";
  const html = guideSections()
    .map((part) => {
      let body = "<h3>" + part.title + "</h3>";
      if (part.text) body += part.text.map((t) => "<p>" + t + "</p>").join("");
      if (part.steps)
        body +=
          "<ol>" +
          part.steps.map((s) => "<li>" + s + "</li>").join("") +
          "</ol>";
      if (part.groups)
        body +=
          '<div class="guide-keys">' +
          part.groups
            .map(
              (g) =>
                "<section><h4>" +
                g.name +
                "</h4><dl>" +
                g.keys
                  .map(
                    ([k, d]) => "<dt>" + keyIcon(k) + "</dt><dd>" + d + "</dd>",
                  )
                  .join("") +
                "</dl></section>",
            )
            .join("") +
          "</div>";
      return body;
    })
    .join("");
  panel("Útmutató", '<div class="guide">' + html + "</div>");
  // szélesebb panel, hogy a billentyűcsoportok két oszlopba férjenek
  ui.classList?.add("guide");
}
