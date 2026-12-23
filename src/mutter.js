// A Glincs morgolódása: mit mond éppen és meddig. Mellékhatás nélküli; a
// feliratot a glincsui.js rajzolja. Egy helyzet mondatai kevert sorrendben
// fogynak el, és csak a teljes készlet után ismétlődnek. A mondatok itt rendes
// helyesírással állnak; a raccsolást a lisp teszi hozzá.
export const LINES = {
  // egyszeri események
  start: [
    "Na, lássuk. Ki kötötte be ezt a sok boldogságot?",
    "Gyűlölöm a gyors internetet. Mindenki olyan vidám tőle.",
    "Ma este itt mindenki társasozni fog. Kénytelen lesz.",
    "Egy egész település online. Undorító. Kezdjük.",
    "Szép munka, szerelőkém. Kár érte. Hehe.",
    "Hoztam zsákot, hoztam rosszkedvet. Indulhatunk.",
  ],
  spotted: [
    "Jaj ne! Megláttak! Pedig milyen lapos voltam!",
    "Ki szólt nekik? Biztos a kutya. Mindig a kutya!",
    "Én csak a mérőórát jöttem leolvasni!",
    "Ez nem az, aminek látszik! Vagyis de, pont az!",
    "Zöld szőr, tele zsák... miből jöttek rá?",
    "Nem én voltam! És holnap se én leszek!",
    "Hé, nem ér zseblámpával nézni!",
    "Tíz perc nyugalmam nem lehet ebben a faluban!",
  ],
  cleared: [
    "Leráztam őket. Naná. Ezek a lábak nem csak szőrösek!",
    "Hazamentek kakaózni. Puhányok.",
    "Hol is tartottam? Ja igen: a gonoszságnál.",
    "Ennyi? Csalódott vagyok. Egy kicsit élveztem.",
    "Huh. Erre a futásra jár egy egész hagymás szendvics.",
    "Elfelejtettek. Mint engem mindenki. Hmpf.",
    "Csend. Végre. Utálom, de jó.",
  ],
  caught: [
    "Kiengedtek jó magaviseletért. Nagy hiba volt.",
    "Az a bilincs csípte a szőrömet!",
    "Egy perc a rácsok mögött, és karácsonyi zene szólt. Kínzás!",
    "Hol a zsákom? Ki nyúlt a zsákomhoz?",
    "Megígértem, hogy jó leszek. Keresztbe tett ujjal.",
    "Ezt még felírom. Hosszú lista lesz.",
  ],
  toTree: [
    "Hókusz, pókusz, ronda fenyő!",
    "Én most egy fa vagyok. Kérdés?",
    "Recs. Reccs. Meg is van.",
    "Utálom ezt. Viszket a tűlevél.",
    "Gyökeret eresztek, a szó legrosszabb értelmében.",
    "Fa vagyok. Méghozzá sértődött.",
  ],
  // folyamatos helyzetek
  idle: [
    "Mit bámulok itt? Dolgozni kéne. Fúj, dolgozni.",
    "Hideg van. A szívemnek pont jó.",
    "Ha itt valaki énekelni kezd, én kiabálok.",
    "Gondolkodom. Gonoszul.",
    "Mindenhol égősor. Fáj a szemem.",
    "Miért van minden ablakban mosoly?",
    "Hallom, ahogy töltődik a filmjük. Már nem sokáig.",
    "Megállni sosem jó. Megtalál a jókedv.",
    "Egy percet pihenek. Utána kétszer olyan mogorva leszek.",
    "Forró csoki szag. Hányingerem van.",
    "Valaki fahéjat szórt a levegőbe. Feljelentem.",
    "Ha jobban figyelek, hallom, ahogy valaki örül. Borzalom.",
    "A csend a legszebb karácsonyi dal.",
    "Állok, és utálkozom. Ez is munka.",
  ],
  walk: [
    "Bandukolok, mint egy rendes ember. Megalázó.",
    "Csupa kábel, csupa mosoly. Majd én rendet teszek.",
    "Egy oszlop, két oszlop... hány oszlop van még?",
    "Ki talált ki ennyi házat? És mind világít!",
    "Hó megy a szőröm közé. Persze hogy megy.",
    "Nem lopakodom. Sétálok. Gyanúsan.",
    "Boldog ünnepeket, mondják. Kinek?!",
    "Lépek egyet, morgok egyet. Így megy ez.",
    "Itt mindenki köszön. Micsoda bunkóság.",
    "Régen a falu végén se volt térerő. Szép idők.",
    "Fáj a talpam. Fáj a derekam. Fáj a karácsony.",
    "Ha még egy hóember rám vigyorog, lefejelem.",
    "Az egész település egy nagy csilingelés.",
    "Csak jöttem, láttam, kihúztam.",
    "Gigabit, gigabit... nekem egy bit is sok volt.",
    "Ezek még a kutyának is adtak wifit.",
    "Otthon a barlangban nincs net. Csak én. Tökéletes.",
    "Vajon a mérnök úr tudja, hogy ma rossz napja lesz?",
  ],
  sneak: [
    "Csss... kis lépés, nagy gonoszság.",
    "Lapos vagyok, mint a karácsonyi bejgli.",
    "Ropog a térdem. Lebuktat a saját térdem!",
    "Bokor vagyok. Zöld, mérges bokor.",
    "Lábujjhegyen, mint aki ajándékot visz. Pfuj.",
    "Senki se lát. Remélem. Hahó? Nem, ne hahó!",
    "Halkabban morogj, te szerencsétlen. Jó, morgok halkabban.",
    "A pocakom húzza a havat. Milyen méltóságteljes.",
    "Guggolva még az utálat is nehezebb.",
    "Ha valaki kérdezi, elgurult egy gombom.",
  ],
  run: [
    "Lihegek! Utálok lihegni!",
    "Futok, de nem örömömben!",
    "Ki rendelt ekkora települést?!",
    "Szúr az oldalam! Biztos a jókedv!",
    "Gyorsabb vagyok, mint a netjük lesz!",
    "Csúszik! Csúszik! Miért nem szórnak itt sót?!",
    "Ilyenkor bánom a reggeli hat szendvicset!",
    "El az útból, hóemberek!",
    "Zizeg a szőröm a széltől! Rémes frizura!",
    "Egy-két, egy-két... utálom a számolást is!",
    "Nem sietek! Csak dühösen haladok!",
    "Ha ezt látná a doktorom! Mondta, hogy fussak. Hah!",
    "Repül a zsák, repül a bosszú!",
    "Sálat vettem, nem futócipőt!",
  ],
  splice: [
    "Szálanként kötötte be. Szálanként! Ki ér rá ennyire?",
    "Pici kis üvegszál... pici kis reccs.",
    "Piros, zöld, kék... karácsonyi színek. Pfuj, el vele.",
    "Ezt valaki szeretettel hegesztette. Undorító.",
    "Hopp, szétcsúszott. De kár. Hehehe.",
    "Nem látom a szemüvegem nélkül. Mindegy, tépem.",
    "Ennek a kötésnek annyi, mint a jókedvnek.",
    "Hű de szép munka. Majd nem lesz.",
    "Szálvég ide, szálvég oda, sorozat sehova.",
    "Tizenkét szál, tizenkét család, egy csendes este.",
    "Ne csavarodj az ujjamra, te kis fénylő giliszta!",
    "Két tizedes csillapítás? Mindjárt végtelen lesz.",
    "Ollóm nincs, de fogam van.",
    "Bontom, bontom, mint az ajándékot. Csak fordítva.",
  ],
  cable: [
    "Gyere le onnan, te hosszú, fekete spagetti!",
    "Tekerem, tekerem... ki húzott ki ennyi kábelt?!",
    "Ez jó lesz szárítókötélnek. A zoknimnak.",
    "Nehezebb, mint amilyennek utáltam.",
    "Búcsúzz el a videóktól, te sárga ház!",
    "Hozzám tekeredett! Ki kit lop itt?!",
    "Csak semmi csomó... jaj. Csomó.",
    "Nyolcas alakban kéne feltekerni. Hah! Gombócban lesz.",
    "Ez a kábel fázik. Hazaviszem.",
    "Egy végével kevesebb. Vagy kettővel?",
    "Húzd meg, ereszd meg... inkább csak húzd.",
    "Most szakad meg a kedvenc sorozatuk. A legjobb résznél!",
    "Akadj csak be, akadj, én is ezt tenném a helyedben.",
    "Akciós kábel. Száz százalék engedmény.",
  ],
  box: [
    "Doboz. Mindig egy doboz. És sosem ajándék.",
    "Hány csavar tartja ezt? Mind?!",
    "Osztó? Én nem osztok. Én viszek.",
    "Kinyitom, kiborítom, elviszem.",
    "Ebben nincs is meglepetés. Csak műanyag.",
    "Nehéz, hideg, szürke. Végre valami, ami tetszik.",
    "Rozsdás csavar, régi barátom.",
    "Ezt felrakni egy óra volt. Levenni egy morgás.",
    "Jó lesz etetőnek. Nem etetek senkit, de jó lesz.",
    "Ha beleférnék, benne laknék.",
  ],
  unload: [
    "Befelé a kocsiba, az összes kis öröm!",
    "Rend? Nem kell rend. Dobáld be!",
    "Ennyi holmi, és egyik se nekem szól.",
    "Tele a csomagtartó, üres a település. Szép.",
    "Fordított Télapó-szolgálat. Házhoz megyünk, és elvisszük.",
    "Aú, a lábamra ejtettem. Kábeldob, felírtalak!",
    "Ezt majd otthon nem használom. De az enyém!",
    "Fér még! Ha nem fér, rúgok rajta.",
    "Pakolok, mint a manók. Csak fizetés nélkül.",
    "Csukódj már be, te vacak ajtó!",
  ],
  pick: [
    "Ez az enyém! Vagyis... az volt, amikor loptam.",
    "Gyere vissza a papához, kis zsákmány.",
    "Bezzeg ezt itt hagyják. Rendetlenek.",
    "Kétszer lopom el ugyanazt. Hatékony.",
    "Kicsit havas lett. Mint a hangulatom.",
    "Senki nem nyúlt hozzá? Micsoda becsületes népség. Fúj.",
  ],
  full: [
    "Tele a zsák. Bezzeg a szívem kong.",
    "Húzza a vállam! Hol az a kocsi?",
    "Több nem fér bele. Pedig a gonoszság még bírná.",
    "Megyek ürítek, mielőtt kiszakad a varrás.",
    "Olyan vagyok, mint a Télapó. Csak őszinte.",
    "Csörög a zsák. Mindenki hallja. Csodás.",
    "Miért parkoltam ilyen messze? Ki parkol ilyen messze?!",
    "Ez a zsák is hízott az ünnepekre.",
  ],
  watched: [
    "Néz valaki? Érzem a tarkómon. Szőrös, de érzi.",
    "Ne nézz ide, ne nézz ide...",
    "Fütyörészek. Ártatlanul fütyörészek.",
    "Én csak egy nagyon zöld járókelő vagyok.",
    "Miért pont most fordul meg?!",
    "Lassan, feltűnésmentesen elpárolgok.",
    "Kabátban vagyok. Szőrkabátban. Ez a sztori.",
    "Az a sapkás engem néz? Engem néz.",
    "Jaj, jaj, jaj, csak ne a zsákot nézze!",
    "Ha nem mozdulok... nem, ez nem dinoszaurusz.",
  ],
  dog: [
    "Fogd be, te szőrös riasztó!",
    "Csitt! Van egy fél kiflim! Csitt!",
    "Én is tudok ugatni! Vau! Na tessék!",
    "Ez a kutya személyesen utál.",
    "Jó kutya! Rossz kutya! Hangos kutya!",
    "Nem vagyok én macska! Nézz már meg jobban!",
    "Pont egy tacskó buktat le? Mit szólnak otthon?",
    "Ne szagolgass! Tavaly fürödtem!",
  ],
  chase: [
    "Nem kaptok el! Senki se kap el!",
    "Hagyjatok! Csak kábel! Van még a boltban!",
    "Miért engem?! Kergessétek a Télapót, ő éjjel jár be!",
    "Lábaim, ne hagyjatok cserben!",
    "Vissza a fánkotokhoz, kék sapkások!",
    "Jobbra! Nem, balra! Ki tervezte ezt a várost?!",
    "Ti futni se tudtok rendesen!",
    "Ez zaklatás! Glincszaklatás!",
    "Csak a zsákot ne! A zsák ártatlan!",
    "Beszéljük meg! Futás közben!",
    "Fúj a síp, csörög a bilincs. Micsoda ünnepi zene!",
    "Ha elkaptok, egész este morogni fogok nektek!",
    "Az autóm! Hol az autóm?! Zöld, mint én!",
    "Adót se fizetek, de futni tudok!",
    "Elestem volna? Nem! Ez taktikai csúszás!",
    "Áááá! Vagyis: hahaha! Áááá!",
  ],
  hunted: [
    "Ki innen a kék körből, de fürgén!",
    "Keresnek. Végre valaki keres engem az ünnepekkor.",
    "Itt vannak valahol. Hallom, ahogy szuszognak.",
    "Kell egy bokor. Egy kapualj. Egy másik ország.",
    "Nem vagyok itt. Sosem voltam itt.",
    "Rádióznak rólam. Remélem, a jobbik profilomat írják le.",
    "Fal mellett, árnyékban, morgás nélkül. Na jó, morogva.",
    "Csak ki a körből, aztán vissza a rosszalkodáshoz.",
    "Ennyi rendőr egyetlen Glincsre! Megtisztelő.",
    "Ha most tüsszentek, vége.",
    "Merre van a kifelé? Mindig a hosszabbik út.",
    "Körözött vagyok. Kerek arcomhoz illik.",
  ],
  safe: [
    "Itt nem találnak meg. Csak győzzem kivárni.",
    "Számolok tízig. Egy, kettő... unom.",
    "Keressetek csak ott, ahol nem vagyok.",
    "Várok. A várakozás a morgás edzőterme.",
    "Mindjárt feladják. Hideg van, letelt a műszak.",
    "Innen nézve egész vicces, ahogy szaladgálnak.",
    "Türelem, öreg Glincs. A türelem is lehet gonosz.",
    "Addig kitalálok még három sértést.",
  ],
  tree: [
    "Fa vagyok. A fák nem morognak. Mmmmf.",
    "Csak semmi díszítés! Hozzám ne érjen senki!",
    "Ha valaki csillagot tesz a fejemre, harapok.",
    "Viszket az orrom. Van a fának orra?",
    "Belém fészkel egy cinke. Remek. Nagyszerű.",
    "Csúnya fa? Te vagy csúnya fa!",
    "Állok, mint a cövek. Mint egy dühös cövek.",
    "Hullik a tűlevelem. Ez az idegességtől van.",
    "Itt a gömb is lóg rajtam, meg a kedvem is.",
    "Ne nézd a lábam, rendőrkém, ez itt gyökér.",
    "Kutya, eszedbe ne jusson! Én NEM vagyok olyan fa!",
    "Féláron se vinne el senki. Pont ez a terv.",
  ],
  treeWalk: [
    "Sétáló fenyő. Biztos senkinek se tűnik fel.",
    "Csak a szél visz! Fúúú! Szél!",
    "Átültetnek, semmi látnivaló!",
    "Gyökerestül megyek. Recseg minden ágam.",
    "Ez a fa most odébb áll. Szó szerint.",
    "Potyognak a tűim. Majd nyomot hagyok. Zseniális.",
    "Ki látott már futó karácsonyfát? Most mindenki.",
    "Megállok. Mindjárt megállok. Fa módra.",
  ],
  treeSeen: [
    "Nem veszi be! Pedig milyen szép tobozom van!",
    "Mit nézel? Nem láttál még fenyőt káromkodni?",
    "Látta az egészet! A hókuszt is, a pókuszt is!",
    "Fa vagyok! Na! Higgy már a szemednek!",
    "Jó, jó, tudom, hogy tudod.",
    "Vágjatok ki innen! Nem úgy!",
  ],
  drive: [
    "Rükverc, kettes, bosszú!",
    "Ki tett ide kereszteződést?!",
    "Csörömpöl hátul a zsákmány. Imádom. Vagyis utálom.",
    "Menjen már az a kombi! Vasárnapi vezető!",
    "A rádióban is karácsony. Kikapcsolom. Letépem.",
    "Zöld autó, zöld sofőr, sárga irigység.",
    "Index? Mi az az index?",
    "Fűtés nem megy. A haragom melegít.",
    "Jobb kéz szabály? Nekem mindkét kezem bal.",
    "Aki dudál, annak elviszem a routerét.",
    "Ez a kocsi is csak nyikorog. Mint én.",
    "Hol a fék? Ja, megvan. Kár.",
    "Piros lámpa? Nekem minden lámpa sok.",
    "Kátyú! Na, legalább valami rossz is van itt.",
  ],
  parked: [
    "Ülök az autóban. Lehetne rosszabb. Lehetne jobb. Nem.",
    "Parkolok. Remélem, útban vagyok.",
    "Jó meleg ez az ülés. Kiszállni meg hideg. Pfff.",
    "Sehol egy szabálytalanul parkoló Télapó, akit bejelenthetnék.",
    "Na, indulás. Vagy még morgok egy sort.",
    "Beragadt a kézifék. Bennem is valami.",
    "Ha most elindulok, legalább szól a motor, és nem a harangok.",
    "Hol is a kulcs? A szőrömben. Mindig a szőrömben.",
  ],
  driveChase: [
    "Taposs bele, öreg! Taposs bele!",
    "Szirénával jönnek! Fáj a fülem!",
    "Félre! Rossz kedvem van, és rossz a fékem!",
    "Ezt a kanyart még a rénszarvas se venné be!",
    "Utolérni? Engem? Ezzel a kis kék dobozzal?",
    "Hullik a kábel hátulról? Nem baj! Csúszós!",
    "Csatold be magad, zsák!",
    "Vezetek, menekülök, morgok. Három dolog egyszerre!",
    "Villognak, mint egy karácsonyfa! Rémes!",
    "Nem állok félre! Ez most az én sávom!",
  ],
  finish: [
    "Már alig van mit utálni. Elérzékenyülök. Nem!",
    "Mindjárt sötét lesz az összes router. Gyönyörű.",
    "Még egy kicsi, és csend lesz. Szép, sértődött csend.",
    "Utolsó simítások. Utolsó tépések.",
    "Lassan mehetek haza duzzogni.",
    "Pár darab maradt. Azt hitték, elfelejtem.",
    "Holnap mindenki egymással fog beszélgetni. Szörnyű bosszú.",
    "Ennyi munka után jár nekem egy üveg savanyú uborka.",
  ],
};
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
