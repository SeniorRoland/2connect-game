// Útmutató (U billentyű, jobb felső ikonsor): tömör összefoglaló a játék
// lényegéről, menetéről és a billentyűkről. A guideSections mellékhatás nélküli
// adat (tesztelhető); a guide a meglévő panelben jeleníti meg. A feliratok
// rögzítettek, nem felhasználói adatok.
import { G, sizes, types, ui } from "./state.js";
import { LEVELS } from "./town.js";
import { metres } from "./span.js";
import { panel } from "./equipment.js";
import { controlIcon } from "./touchmode.js";

const TOUCH_CONTROLS = [
  {
    name: "Mozgás",
    keys: [
      ["Bal kar", "járás, a peremén futás; autóban gáz, fék, kormány"],
      ["Jobb kar", "belső nézetben nézelődés"],
      ["F", "beszállás, kiszállás"],
    ],
  },
  {
    name: "Munka",
    keys: [
      ["Kattintás", "a gombra írt művelet a közeli ponton"],
      ["E nyomva", "gyorsmenü: koppints egy elemre, kívül a funkciói nyílnak"],
      ["I", "inventori (koppintásra kézbe veszed)"],
      ["T", "kötéstálca"],
      ["B", "hátsó ajtó"],
      ["X", "kábelhúzás megszakítása"],
      ["J", "tipp: hiányzó anyag, hibajegynél a hiba helye"],
      ["Hosszú nyomás", "raktér: az összes egy fajtából"],
    ],
  },
  {
    name: "Nézet",
    keys: [
      ["Húzás", "izometrikusan körülnézés"],
      ["Két ujj", "nagyítás izometrikusan és a 3D-s tálcán"],
      ["Felső ikonok", "nézetváltás, hang, útmutató, súgó, térkép, menü"],
    ],
  },
];
export function guideSections(touch = G.touch) {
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
        "Kábelt a KP-tól oszlopig vagy aknáig húzol, onnan tovább a házig: kattintás vagy E az egyik, majd a másik végnél.",
        "Az oszlopra vagy aknára kötődobozt szerelsz, és a kötéstálcában (T) összekötöd a szálakat; ha kell, osztóval.",
        "Az M térkép mutatja, hol van jel, hol szakadás; a jelöléseit a jobb felső jelmagyarázat magyarázza. A térképen P-vel előre megrajzolhatod a nyomvonalat, és látod, elég-e hozzá az anyag.",
        "Ha minden ház él, kész a pálya. Utána az O menüben hibajegyet kérhetsz.",
      ],
    },
    {
      title: "Szabályok",
      rules: [
        {
          name: "Kábel",
          items: [
            "Típusok (pászma × szál): " +
              types.map(([p, f]) => p + "×" + f + " = " + p * f).join(", ") +
              " szál.",
            "Csak a KP-ból vagy már betáplált oszlopból, aknából indulhat, és minden pontba egy kábel érkezhet. A KP-ból házba közvetlenül nem mehet, és házból nem megy tovább.",
            "A légkábel egy szakasza legfeljebb " +
              Object.values(LEVELS)
                .map((l) => metres(l.span) + " m (" + l.name + ")")
                .join(", ") +
              ". Aknából vagy aknába bármilyen hosszú lehet.",
            "A jel a távolságtól és az osztástól nem gyengül.",
          ],
        },
        {
          name: "Ház",
          items: [
            "Legalább annyi szálas kábel kell, ahány lakás van benne (N).",
            "A kábel 1–N. szála az 1–N. lakásé: a ház csak akkor él, ha mindegyiken jön jel. Más szálon érkező jel nem számít.",
            "A ház doboza a bekötéssel együtt, ingyen jár.",
          ],
        },
        {
          name: "Kötés",
          items: [
            "A lerakott kábel magában nem viszi tovább a jelet: kötődoboz kell, és a bejövő (bal) szálat a kimenőhöz (jobb) kell kötni. A szál színe és száma eltérhet.",
            "Egy ponton egy kötődoboz lehet. Minden szálvég és osztóport egyszer köthető; a foglaltat előbb bontsd.",
            "Két kábel szabad szálai a Szabad szálak 1:1 gombbal egyszerre köthetők. A Visszavonás a tálca lépéseit veszi vissza.",
          ],
        },
        {
          name: "Osztó",
          items: [
            "Az " +
              sizes.map((n) => "1:" + n).join(", ") +
              " osztó a bemenetére kötött szál jelét minden kimenetén kiadja.",
            "Egy ponton legfeljebb két osztó követheti egymást; a következő ponton újra oszthatsz.",
            "A kimeneteit is kösd be: egyenként, vagy a kimenet menüjében a Szabad kimenetek sorban paranccsal.",
          ],
        },
        {
          name: "Anyag",
          items: [
            "A készlet véges, a raktér nem töltődik fel. Pakolni gyalog, a nyitott hátsó ajtó mögött lehet; beépíteni csak azt, ami az inventoriban van.",
            "Bontáskor minden visszakerül az inventoriba. Kábelt törölni, dobozt leszerelni a pont kezelésében (E) lehet; a mögötte levő rész jel nélkül marad.",
            "Ha kevés az anyag a befejezéshez, a fejléc jelzi; a J megmutatja, mi hiányzik.",
          ],
        },
        {
          name: "Pontozás",
          items: [
            "Győzöl, ha minden ház egyszerre él. Időkorlát nincs, veszíteni nem lehet.",
            "A költségbe minden beépített kábel, doboz és osztó beleszámít, a jel nélküli is. A hosszabb és a több szálas kábel drágább.",
            "XP házanként egyszer, az első bekötéskor jár: annál több, minél olcsóbb a jel útja, és minél több ház osztozik rajta.",
          ],
        },
        {
          name: "Közlekedés",
          items: [
            "A szinteket rámpák és lépcsők kötik össze; az autó csak a rámpán megy fel. A támfal nem járható át, és a fölötte levő pont alulról nem érhető el.",
            "Beszállni az autó mellett, vele azonos szinten lehet, megkezdett kábellel nem.",
          ],
        },
        {
          name: "Hibajegy",
          items: [
            "Kész pályán kérhető, egyszerre egy. Egy hiba van: szakadt kábel vagy kiesett szálkötés, valahol a panaszos ház jelének útján.",
            "Vizsgáld a pontokat (E): látszik, melyik kábelen hány szálon van jel. A J két pont közé szűkíti a hiba helyét.",
            "A szakadást a kábel végén, a pont kezelésében javítod, a kiesett kötést a tálcában kötöd újra. Anyag nem kell hozzá, az eredményed nem változik.",
          ],
        },
      ],
    },
    {
      title: "Glincs Titkos Akciója",
      text: [
        "Kész, hibátlan pályán az O menüből indítható. A Glincs lebontja a hálózatot, és a zöld autójával viszi el. A megépített pályád, a mentésed és az eredményeid nem változnak.",
        "A Glincs közben folyton morgolódik: a megjegyzéseiből az is kiderül, ha figyelnek vagy ugat egy kutya.",
        "Győzöl, ha minden az autóban van, és senki sem üldöz. A legjobb tíz idő nehézségenként látszik.",
      ],
      rules: [
        {
          name: "Bontás",
          items: [
            "A házaktól haladj befelé: előbb a kábel összes kötését bontsd (mindkét végén), aztán vidd a kábelt. Az a kábel, amelyikből még megy tovább másik, nem bontható.",
            "A dobozok az osztóikkal együtt az összes kábel után jönnek. A ház doboza a bekötőkábellel jön le.",
            touch
              ? "A munkához tartsd nyomva a gombot, és közben állj egy helyben."
              : "A munkához tartsd nyomva az E-t, és közben állj egy helyben.",
            "A zsákba 3 tárgy fér; a Glincs-autó hátuljánál ürítsd ki.",
          ],
        },
        {
          name: "Rendőrök",
          items: [
            "A gyalogos rendőr 22, a járőrautó 27 méterről vesz észre, ha feléd néz. Épület és támfal mögött nem látszol, guggolva feleakkora a távolság.",
            "A kutya futásra 14, sétára 6, guggolásra 3 méterről ugat, és odahívja a közeli rendőröket.",
            (touch ? "A „Fa alak” gombbal" : "G-vel") +
              " ronda, száraz karácsonyfává változol: mozdulatlanul állva a rendőrök nem vesznek észre, és a kutya sem ugat. Ha mozogsz, vagy épp látnak vagy üldöznek, nem segít. Teli erővel 15 másodpercig tart, 30 alatt töltődik fel; közben nem bonthatsz és nem pakolhatsz.",
            "Üldözéskor a kék kör a veszélyes zóna, 1 csillagnál 40, 5 csillagnál 100 méteres sugárral. A körözés csak a körön kívül cseng le.",
            "Minden újabb észlelés eggyel több csillag: nagyobb kör, több rendőr, lassabb lecsengés.",
            "Elkapáskor +1 perc jár, a zsák tartalma ott marad (felveheted), és az autódnál kezdesz újra. A harmadik elkapás a vége.",
          ],
        },
      ],
    },
    {
      title: "Irányítás",
      groups: touch
        ? TOUCH_CONTROLS
        : [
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
                ["J", "tipp: hiányzó anyag, hibajegynél a hiba helye"],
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
                ["P", "térképen: saját terv rajzolása"],
                ["R", "térképen, győzelem után: referenciaterv"],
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
      if (part.rules)
        body +=
          '<div class="guide-rules">' +
          part.rules
            .map(
              (g) =>
                "<section><h4>" +
                g.name +
                "</h4><ul>" +
                g.items.map((t) => "<li>" + t + "</li>").join("") +
                "</ul></section>",
            )
            .join("") +
          "</div>";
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
                    ([k, d]) =>
                      "<dt>" + controlIcon(k) + "</dt><dd>" + d + "</dd>",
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
