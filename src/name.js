// A játék neve egy helyen: fejléc, kezdőképernyő. Az index.html címe
// kézzel egyezik vele (tests/name.test.mjs). A mentési kulcsok (2connect.…)
// a régi néven maradnak, hogy a meglévő mentések és beállítások megmaradjanak.
export const NAME = "GTMR",
  FULL_NAME = "Gigabites Türelmet Megkövetelő Rendszer",
  // télen a kezdőképernyő alcíme
  WINTER_NAME = "Gigabites Télapó-Megfigyelő Rendszer",
  // a szerelő cége: a furgon oldalán és a furgon fölötti címkén
  COMPANY = "2Connect";
// A package.json verziója; a Vite írja be (vite.config.js), Node-tesztben üres.
export const VERSION =
  typeof __APP_VERSION__ == "string" ? __APP_VERSION__ : "";
