# Játékos kézikönyv

A cél minden H jelű igényhelyre eljuttatni a központ optikai jelét. A fejléc az aktív házak számát mutatja. Az összes ház bekötése után folytatható a karbantartás. Nincs időkorlát vagy külön győzelmi képernyő.

Az új játék háromszintes településen indul (lásd „Település és szintek”); a korábbi mentések a régi, sík településükön folytatódnak. Egyszintes családi házak és lapostetős, több szintes társasházak állnak. A társasházakban szintenként két lakás található: két-, három- vagy négyszintesek, így 4, 6 vagy 8 lakásosak. A ház azonosítója mellett zárójelben olvasható a lakásszám. A bekötőkábelnek legalább ugyanennyi szálat kell tartalmaznia, és a ház csak akkor lesz aktív, ha legalább ennyi különböző bekötőszálon megérkezik a jel. A ház vizsgálatakor látható, hány szükséges szálon van jel. Egy családi házhoz továbbra is egy szál elegendő. A korábbi mentések házainak lakásszáma megmarad.

## Tapasztalati pontok

Egy ház első sikeres bekötésekor XP jár, és az eredmény a fejlécben látható. A hosszabb és nagyobb kapacitású kábel, a kötődoboz és az osztó növeli az útvonal költségét, így csökkenti a jutalmat. A ténylegesen jelet szállító közös eszközök költsége az adott pillanatban ezeket használó aktív házak között oszlik meg; társasháznál az összes élő bekötőszál útja számít. A jutalom `max(1, kerekítve(1000 / (1 + megosztott költség)))` XP; a kábel költsége a hossza szorozva az 1×1, 1×4, 2×6 és 4×6 típushoz rendelt 1, 1,3, 1,8 és 2,4 értékkel. Egy használt doboz költsége 0,8, az osztóé `0,6 + 0,2 × kimenetszám`.

Az utcák enyhén kanyarognak és T-elágazásokat is tartalmaznak. A szélesebb járdák mentén fák és gyalogosok is megjelennek; az autó megáll a közvetlenül előtte álló szereplőnél, de a járdán álló mellett elhaladhat. A korábbi mentések utcái nem rendeződnek át.

A házért csak egyszer jár jutalom: az ismételt jelterjedés, a bontás, illetve a hibajavítás nem ad újabb XP-t. A már kiosztott pont nem változik, ha később több ház osztozik a hálózaton. Korábbi mentés betöltésekor a már aktív házak jutalmazottnak számítanak, de nem kapnak visszamenőleg pontot.

## Kezelés

| Billentyű                      | Funkció                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W / A / S / D                  | Izometrikus nézetben gyalog mozgás a képernyőhöz képest felfelé, balra, lefelé, jobbra; a szerelő a haladás irányába fordul                                                                                                                                                                                |
| Shift + mozgás                 | Gyalog futás (a séta kétszeres tempójával), mindkét nézetben                                                                                                                                                                                                                                               |
| W / S                          | FPS-ben és járműben előre / hátra                                                                                                                                                                                                                                                                          |
| A / D                          | Gyalogos FPS-ben oldalazás, járműben kormányzás                                                                                                                                                                                                                                                            |
| V                              | Izometrikus és belső nézet váltása                                                                                                                                                                                                                                                                         |
| Bal / jobb nyíl                | Izometrikus kamera negyedfordulata áttűnéssel; szabad szögből a következő sarok nézetre                                                                                                                                                                                                                    |
| Középső egérgomb húzva         | Izometrikus szabad forgatás                                                                                                                                                                                                                                                                                |
| Bal egérgomb húzva             | Izometrikus körülnézés; pár másodperc múlva magától visszatér a szerelőre                                                                                                                                                                                                                                  |
| Görgő                          | Izometrikus nagyítás, kicsinyítés                                                                                                                                                                                                                                                                          |
| + / − / 0                      | Izometrikus nagyítás, kicsinyítés, alaphelyzet                                                                                                                                                                                                                                                             |
| Kattintás, egér vagy négy nyíl | FPS-ben körülnézés gyalogosan                                                                                                                                                                                                                                                                              |
| F                              | Beszállás az autó közelében vagy kiszállás                                                                                                                                                                                                                                                                 |
| B                              | Hátsó ajtó nyitása vagy zárása gyalog az autó mögött; izometrikus nézetben a raktárpanel is megnyílik                                                                                                                                                                                                      |
| I                              | Inventori megtekintése; eszköz kiválasztása a slotra dupla kattintással                                                                                                                                                                                                                                    |
| E                              | Helyzettől függően: FPS-ben a célzott raktári tároló választója; hálózati pontnál a kiválasztott eszköz használata, üres kézzel kábel indítása (egy kábeltípusnál azonnal, többnél kábelválasztó) vagy vizsgálat; pont nélkül az autó hátuljánál a hátsó ajtó nyitása, illetve izometrikusan a raktérpanel |
| X                              | Kábellehelyezés megszakítása, a kábel az inventoriban és kézben marad                                                                                                                                                                                                                                      |
| T                              | Kötéstálca a közeli doboznál                                                                                                                                                                                                                                                                               |
| M                              | Térkép megnyitása és bezárása                                                                                                                                                                                                                                                                              |
| H                              | Súgó be- és kikapcsolása: a jobb alsó sarokban a helyzethez illő billentyűk listája. Az alsó sáv csak az éppen végrehajtható funkciókat mutatja (pl. E KP, F Beszállás, T Kötéstálca), és eltűnik, ha nincs ilyen; térképen a jelmagyarázat                                                                |
| N                              | Hang némítása és visszakapcsolása (a hang az első kattintás vagy billentyű után indul)                                                                                                                                                                                                                     |
| O                              | Menü: útmutató, hangerő, hibaszimuláció vagy új játék 1–20 házzal                                                                                                                                                                                                                                          |
| Esc vagy ×                     | Egér felszabadítása, panel vagy térkép bezárása (a panel fejlécén a × görgetéskor is látszik)                                                                                                                                                                                                              |

A képernyő alján ellenőrizd a kiválasztott pont azonosítóját. Állj az autó mögé, és B-vel nyisd ki a hátsó ajtót. Izometrikus nézetben a teljes raktérpanel nyílik meg; FPS-ben nézz a feliratozott kábel-, kötődoboz- vagy osztótárolóra, majd E-vel nyisd meg annak választóját. A panel két oszlopában (Raktér, Inventori) minden tárgytípusnak egy slotja van: rajz, rövid azonosító (például 2×6, KD, FBT 1:4), típus és darabszám. A slotot egérrel áthúzhatod a másik oszlopba, vagy a slot Felvesz / Visszatesz gombjával egyesével pakolhatsz. Esc bezárja a panelt, az ajtó nyitva marad; mögötte B-vel zárható. Beszálláskor bezárul. I-vel az autótól távol is megtekintheted az inventoridat; kábelt vagy kötődobozt a slotjára duplán kattintva választasz ki, a kézben levő eszköz slotja kiemelve látszik. Az elkezdett kábel befejezéséig vagy visszavonásáig a raktér, az eszközváltás és a beszállás le van tiltva. A lehelyezést X-szel vagy az inventori megszakításgombjával állíthatod le; a kábel az inventoriban és kézben marad.

Az új településen élet van: a térkép széléig futó utakon kombik közlekednek a jobb oldali sávban, a térkép szélén tűnnek el és onnan érkeznek; az úton álló szerelő vagy furgon előtt (akkor is, ha oldalról lép a kocsi mellé) lefékeznek és megállnak, dudálnak, a sofőr pedig szitkozódik (buborékszöveg a kocsi fölött); beléjük nem lehet belemenni. A szökőkút körül galambok csipegetnek, közeledésre felrebbennek, majd visszaszállnak; a szökőkútban víz csobog. A régi (klasszikus) településen nincs forgalom és galamb.

Hangok: madárcsicsergés a közeli fákon, a szökőkút csobogása, a szerelőautó motorja (a sebességgel emelkedő fordulattal) és a közeli közlekedő autó, léptek gyalog (futáskor sűrűbben), szárnycsapás, amikor a galambok felrebbennek. Minden hang a böngészőben szintetizált, hangfájl és hálózat nélkül. A böngésző csak az első kattintás vagy billentyű után enged hangot. N némítja és visszakapcsolja, az O menüben csúszkával állítható a hangerő; mindkettőt a böngésző a mentéstől külön (2connect.hang) megjegyzi.

A szerelőautó kisebb lett: a tükreivel együtt is kényelmesen elfér az út egy sávjában; a beszállás, a kiszállás és a hátsó ajtó elérése is a kisebb méretéhez igazodik. A parkolóban álló és a közlekedő autók kombik (üvegezett utastér, tetősín, lámpák, kerek kerekek), a szerelőhöz igazítva valós méretűek (kb. 4,1 × 1,6 × 1,5 m), a lejtőn bólintanak; a parkolóhelyek is valós méretűek. A szökőkút vize kerek lapként tölti ki a medencét.

Az autó W-vel gyorsít, S-sel fékez, majd hátramenetbe kapcsol; gázelvételkor fokozatosan lassul. A/D-vel kormányoz, de csak mozgásban fordul. Tolatáskor a fordulás iránya megfordul. F-fel csak közel álló autóból lehet kiszállni.

## Első bekötés

1. Induláskor állj az autó hátsó ajtajához, nyomj B-t, és vegyél fel egy 2 × 6-os kábelt. Esc után I-vel válaszd ki. Ez két pászmát jelent, pászmánként hat szállal.
2. Keresd meg a KP központot. Amikor az alsó sorban KP látszik, nyomj E-t. Sétálj az O2 oszlophoz, majd újra E. A központ minden induló szálra jelet ad.
3. Menj az autóhoz. B-vel vegyél fel kötődobozt, I-vel válaszd ki. O2-nél E-vel szereld fel.
4. B-vel vegyél fel, I-vel válassz 1 × 1-es kábelt. O2-nél E, majd egy H jelű háznál E. A fizikai út kész, a ház még inaktív.
5. O2-nél T. A bal oldalon kattints a K1·P1·Sz1 szálra, majd a jobb oldalon a K2·P1·Sz1 szálra. Balról jobbra húzással is köthetsz. A sorszámok új, üres pályára vonatkoznak.
6. Esc, majd M. Ellenőrizd, hogy a ház zöld lett. A kötés a kötéstálcán magára a kötés vonalára kattintva, vagy a táblázatban bontható.

## Két ház ellátása egy szálról

Építs második leágazást O2-ről egy másik házhoz, például K3 kábellel. B-vel az autóból vegyél fel egy PLC vagy FBT 1:2 osztót. O2-nél T, majd a szabad szál melletti megfelelő osztógomb. Ha szükséges, bontsd a korábbi közvetlen kötést. Az első osztó azonosítója S1. A PLC és az FBT jelenleg azonos optikai szabályok szerint működik.

| Bal oldal | Jobb oldal |
| --------- | ---------- |
| K1·P1·Sz1 | S1         |
| S1·1      | K2·P1·Sz1  |
| S1·2      | K3·P1·Sz1  |

A ● a rendelkezésre álló jelet mutatja. A szín mellett mindig nézd a pászma és a szál számát is. Az osztó beszerelése önmagában nem kapcsolja össze a végpontokat.

## Pászmacsoportok és osztóhierarchia

A kötéstálca bal és jobb oldala pászma szerint csoportosítja a szálakat. Az oldal tetején a kábelköteg hengere látszik (azonosító, szálszám, útvonal), alatta a pászmák hengerei a pászma színével, azokban a szálak a saját színükkel (12 színes szabvány: kék, narancs, zöld, barna, palaszürke, fehér, piros, fekete, sárga, ibolya, rózsaszín, türkiz). A P1, P2 és további címekre kattintva az adott csoport összecsukható vagy kinyitható; összecsukott pászmánál a kötései szaggatottan a pászma fejlécéhez futnak. A kötések ívelt vonalak, színük a két összekötött szál színe közötti átmenet. A vonalra kattintva a kötés megszűnik; a Visszavonás visszaállítja. Az S azonosítók osztóbemenetet és osztókimenetet jelölnek.

Egy szálat vagy portot kijelölve mellette helyzetérzékeny menü nyílik: szabad bal oldali szálnál „Vágottként jelölés” és „Osztó hozzáadása”, szabad első szintű osztókimenetnél „Osztó hozzáadása”, a táskában lévő osztók típusával és darabszámával. A 2D listában a sor végi ikonok is megmaradtak: a lezáró (fektetett T) ikon a vágottként jelölés, az osztó ikon (egy bemenet, több kimenet) nyitja az osztóválasztót. Így válaszd ki az inventoriban lévő PLC vagy FBT osztót és a méretét. Egy első szintű osztó közvetlenül optikai szálra kerül. A második szintű osztó egy első szintű osztókimenetre kapcsolódhat. Harmadik szint nem építhető. Leválasztáskor az érintett osztók visszakerülnek az inventoriba; a visszavonáshoz újra rendelkezésre kell állniuk.

A kötéstálca bal oldalon a bemenő szálakat, középen az osztókártyákat, jobb oldalon pedig a kimenő kábel szálait jeleníti meg. Az osztó kicsi: bal oldalán a bemeneti port, jobb oldalán az N kimeneti port. Az első szint zöld szegéllyel, a második narancssárga szegéllyel különül el. Egy osztó bemenete a bal oldali szálhoz vagy első szintű kimenethez köthető, kimenete pedig kimenő szálhoz vagy második szintű osztóbemenethez.

## 2D és 3D tálcanézet

A tálca panelfejlécében a „2D” és „3D” gombbal válthatsz a lista és a térbeli nézet között; a böngésző megjegyzi a választást (a mentéstől külön). WebGL nélkül a 3D gomb letiltott. A 3D nézetben bal oldalon a bejövő, jobb oldalon a kimenő kábel látszik: a megblankolt szürke köpenyből kilépnek a színes pászmacsövek, azokból egymással párhuzamosan kivezetve a szálak. A szabad szálvég világos gömb, a kötött a saját színét viseli; a vágott szál végén borostyánszínű kábellezáró áll, mint egy fektetett T. A 2D listában a vágott szál színes vonala ugyanígy T-vel zárul. Az osztók a két kábel között, szintenként állnak, bal oldalukon a zöld bemeneti, jobb oldalukon a kimeneti portokkal. Az osztó bemenete a kiinduló szál (második szintnél az első szintű osztókimenet) magasságában áll; ha két osztó egymásba lógna, az alsó lejjebb csúszik. Kétszintű osztásnál a két kábel automatikusan távolabb kerül egymástól, hogy mindkét osztóoszlopnak legyen helye. A kötések nem mennek át osztón: az útjukba eső osztót (és a feliratát) fölötte vagy alatta kerülik el. A szálkötés panel szélesebb, mint a többi, így a két kábel között több hely marad; a 2D nézetben a két szállista keskeny, a középső sáv kapja a helyet. A kábelválasztók a jelenet fölött, a kötések táblázata alatta marad.

Minden gomb egy eszköztáron van, a panel fejlécében, a cím után függőleges vonallal elválasztva: bal oldalon az ikonos alapgombok (Szabad szálak 1:1: szaggatott párok; Kábelpár bontása: olló; Visszavonás: visszakanyarodó nyíl – a nevük az egér alatt megjelenik), függőleges vonallal elválasztva a két ikonos szűrő. A két kábelt a fejlécben egy-egy legördülő lista választja; a kábel neve mellett a pászma×szál jelölés (pl. K1 · 2×6 · KP → O2) áll. Az első (két szálköteg egy kötéssel) a „csak a kötött szálak” szűrő: bekapcsolva kiemelt; a második kétállapotú gomb az összes pászmát kinyitja, ha van becsukott, különben mindet becsukja.

Kattints egy szálvégre vagy portra a kijelöléshez (sárgán kiemelődik), majd a párjára a kötéshez; ugyanarra újra kattintva elengeded. A kötésre (ívelt szálra) kattintva megszűnik, a Visszavonás visszaállítja. A kijelölt végpont mellett nyíló menüből jelölheted vágottként, vagy szerelhetsz rá osztót; a menü kifelé nyílik, és ha ott takarna, oda kerül (a végpont mellé vagy a vászon egyik sarkába), ahol a legkevesebb szálvéget és portot fedi, hogy a pár másik vége szabadon maradjon, és forgatáskor, nagyításkor követi a végpontot. Kötni húzással is lehet: egy szálvéget vagy portot a párjára húzva; egy pászmacsövet a másik oldal pászmacsövére húzva a két pászma azonos sorszámú szabad szálai 1:1-ben kötődnek (egy Visszavonással visszavonható). Egy pászmát a csövére duplán kattintva nyitsz ki vagy csuksz be; összecsukott pászmánál a kötés a pászmacső zárt végéhez fut. Jobb gombbal húzva néhány fokkal forgathatod, középső gombbal húzva mozgathatod, görgővel nagyíthatod a jelenetet; üres helyen (vagy kötésen) dupla kattintás visszaállítja a nézetet. A kijelölés nézetváltáskor megmarad.

Kötéstípusok: szál–szál kapcsolat „Átmenő”, szál–osztó vagy osztó–szál kapcsolat „Csatlakozó”. A még nem használt bal oldali szálon a „Vágott kötés” művelet „lezárt” állapotot hoz létre.

A szál sorában a „Kötött” felirat és a kábelazonosítók mutatják az összeköttetést. A „Másik kábel” külön jelzi, ha a kapcsolat nem az éppen kiválasztott másik kábelhez vezet. Osztón keresztüli elágazásnál több kábelazonosító is megjelenhet. A foglalt végpontot új kötés előtt bontani kell.

## Település és szintek

Az új játék települése kézzel tervezett, három szintű terepen áll, 30 × 30 egységes pályán. A felső teraszon a kertváros családi házai állnak, a középső szinten a főtér (templom, szökőkút, padok) a belvárosi társasházakkal és a bevásárlóközpont parkolóval, az alsó szinten a lakótelep játszótérrel és a KP központtal. A szintek 0,54 egységgel (kb. három méterrel) térnek el egymástól. A szinteket rámpák és lépcsők kötik össze: rajtuk W-vel kell felmenni vagy lejönni, külön gomb nincs. A támfal nem járható át, a szerelő megáll előtte, mint egy háznál. Ha gyalog ferdén mész neki egy falnak, háznak vagy tárgynak, a szerelő elcsúszik mellette; szemből nekimenve megáll. Az utak szélesek, járdával; az épületek a korábbinál nagyobbak.

A panelházak 4–10 szintesek, 8–20 lakásosak (a társasházszabály ugyanaz: szintenként két lakás). Nem minden telek előfizető: a nem bekötendő házak és panelházak díszletként állnak, takarnak, de nem vizsgálhatók. Kevés előfizetőnél (1–5) egy panelház sem bekötendő, mégis megáll a helyén.

Az autóba csak azon a szinten lehet beszállni, ahol áll (rámpán a kocsi mellől is); másik szintről, támfalon át a játék üzenetet ír. A támfal fölötti házat alulról nem lehet elérni. Az autó a támfal mellett csak addig fordul, amíg az eleje vagy a hátulja nem kerülne át a falon. FPS-ben az új településen csak a közeli (12 egységen belüli) pontoknak van felirata. Kiszállni szabad helyre lehet, különben szintén üzenet jelzi, hogy miért nem. Az autó a rámpán felmegy, a lépcsőn és a támfalon nem. A kábelek a terepet követik: a föld alatti kábel a talaj alatt halad, támfalnál védőcsőben vált szintet, a légkábel a talaj fölött marad. A kábelnek nincs új hosszkorlátja vagy szabálya. A térkép (M) a szinteket árnyalattal, a támfalakat vonallal, a rámpákat nyíllal jelzi. Az M és a többi vezérlés változatlan.

## Térkép, javítás és bontás

KP a központ, O az oszlop, A az akna, H a ház. A kék nyíl a játékos. Zöld ponton van jel, szürke ponton nincs. A sárga kábel jel nélküli, a piros szakasz szakadt. A közvetlenül érintett fogadó pont piros lehet, az utána lévő házak szürkék.

Azonosítók: a kábel K-val kezdődik (K1, K2…; szálai K1·P1·Sz1 alakúak: kábel, pászma, szál), a passzív berendezés (kötődoboz) P-vel (P1, P2…), az osztó S-sel (S1, kimenetei S1·1, S1·2…). A korábbi mentések C-s kábelei, D-s osztói és K központja betöltéskor automatikusan az új jelölésre váltanak.

Az oszlop és az akna közötti kábel az oszlop akna felőli oldalán ereszkedik le, majd a föld alatt éri el az aknát. A föld alatti szakaszt a talaj eltakarja; a nyomvonala a térképen követhető.
Betáplált aknából másik, szabad aknába is lehelyezhető kábel. Ez végig a föld alatt halad. Az akna fedelén minden kábelnek iránya van: az aknából kimenő kábelt sárga nyíl, a beérkezőt szürke jel mutatja a másik vég felé.

Aknából házba vezetett bekötésnél a kábel a föld alatt fut a ház akna felőli faláig; ott egy vékony cső hozza fel a falon levő kis bekötődobozba.

Üres kézzel E-t nyomva a központnál vagy betáplált pontnál a kábel indul: ha egyféle kábel van nálad, azonnal, ha többféle, a kábelválasztó nyílik, ahol a slotra duplán kattintva (vagy az Indítás gombbal) választasz. A választóból a pont vizsgálata is elérhető. A szálak összekötéséhez továbbra is kötődoboz szükséges.
Az aknába telepített kötődoboz a fedélen látható türkiz keresztet kap, maga a berendezés nem áll ki az aknából.

H alatt szimulálj hibát egy működő hálózaton. M-mel térj vissza. Üres kézzel menj a piros szakasz egyik végéhez, E, majd Szakadás javítása. Ha valamit tartasz, B alatt tedd vissza. Ellenőrizd újra a térképet. Ha a ház szürke marad, kövesd visszafelé a kötéseket, az osztó betápját és a további hibákat.

Kábelt levélponttól kezdve bonthatsz. A szakasz visszakerül a készletbe, a hozzá tartozó szálkötések törlődnek. Az új játék felülírja az aktuális állást.

## Grafika

A nap árnyékot vet, az égen felhők sodródnak (FPS-ben látszanak). Lassú gépen a játék magától egyszerűbb grafikára vált (kisebb, majd kikapcsolt árnyék), és ezt egy rövid üzenet jelzi. A szint a címben rögzíthető: `?quality=high` (teljes), `?quality=mobile` (kisebb árnyék), `?quality=low` (árnyék nélkül).

## Egér és mentés

FPS-ben kattints középre. Ha a böngésző engedi a Pointer Lock használatát, a kurzor eltűnik és korlátlanul forgathatod a kamerát. Korlátozott előnézetben egy kör jelenik meg. A középtől kis távolságra folyamatos a fordulás, új kattintással megáll. A kurzor ilyenkor fizikailag elhagyhatja a játékot. A nyílbillentyűk is működnek. A megbízhatóbb rögzítéshez használd a helyi fejlesztői címet külön lapon.

A mentés automatikus, böngészőhöz és webcímhez kötött. A különböző portok, a localhost és a 127.0.0.1 külön állást használhatnak; a fejlesztői változat címe http://127.0.0.1:5173. Tiltott tárhelynél a játék használható, de az előrehaladás elveszhet. A korábbi HTML állása nem kerül át automatikusan.
