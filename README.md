# GTMR – Gigabites Türelmet Megkövetelő Rendszer

A játék neve GTMR (korábban 2Connect); a tároló, a webcím és a böngészőben tárolt mentések kulcsai a régi néven maradtak. Magyar nyelvű, egyjátékos, voxelgrafikás optikai hálózatépítő szimulátor. A 0.4.0 a 2Connect-FPS-4 prototípus fejlesztői kiadása. A projekt Vite-tal fut és épül, a forrás ES-modulokból áll (a petike-a-parkban projekttel azonos felépítés). A Node.js a fejlesztői kiszolgálót, a buildet és a teszteket futtatja. A játék a böngészőben fut. Nincs adatbázis, felhasználói fiók vagy külső API.

## Gyorsindítás Windows alatt

A projekt gyökerében, a package.json mellett indíts terminált. A kipróbált környezet Node.js 26.10.0 és npm 11.19.1. A projektben megadott alsó határ Node.js 22.12 (a Vite 8 miatt). WebGL-képes asztali Chrome vagy Edge, billentyűzet és egér ajánlott.

```powershell
node --version
npm ci
npm run dev
```

Windowson a `start.bat` ugyanezt teszi (első indításkor telepít is). Nyisd meg a [helyi játékot](http://127.0.0.1:5173/). A Vite mentéskor automatikusan frissíti az oldalt. Leállítás Ctrl+C. A port rögzített (5173): ha foglalt, a Vite hibával leáll, mert más címen a böngésző külön mentést használna. Ha a PowerShell tiltja az `npm` szkriptet, használd az `npm.cmd` alakot.

**Kész változat** – az `npm run build` a `dist/` mappába többfájlos változatot készít (index.html, assets/, a Three.js külön fájlban). Ez relatív hivatkozásokat használ, bármilyen statikus kiszolgálóról vagy almappából futtatható (`npm run preview` helyben a 4173-as porton). Fájlként (file://) megnyitva a böngésző nem tölti be a modulokat. Az első npm ci internetkapcsolatot vagy megfelelő gyorsítótárat igényel.

## Parancsok

| Parancs | Eredmény |
|---|---|
| npm ci | Pontos függőségek a lockfájlból, a meglévő node_modules újratelepül |
| npm start vagy npm run dev | Vite fejlesztői szerver a http://127.0.0.1:5173 címen |
| npm test | Hálózati, inventori- és panellogikai tesztek a Node beépített tesztfuttatójával (`tests/*.test.mjs`) |
| npm run test:browser | Vite-build, helyi kiszolgáló és fej nélküli Chrome-próba |
| npm run start-image | A kezdőképernyő két képének újrarajzolása (tools/start-image) |
| npm run build | Többfájlos build a dist/ mappába, a korábbi kimenet felülíródik |
| npm run preview | A build kiszolgálása a http://127.0.0.1:4173 címen |
| npm run format | Prettier átírja a forrást, a teszteket, a package.json-t, az index.html-t és a vite.config.js-t |

A böngészőteszt alapértelmezésben telepített Chrome-ot keres. Másik Chromium esetén PowerShellben például `$env:CHROME_PATH = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`, majd `npm.cmd run test:browser`. A playwright-core nem tölt le böngészőt.

## A szereplők modelljei

A szerelő, a négy járókelő, valamint a Glincs Titkos Akciója mód Glincse és rendőre kódból generált, kockás (4 cm-es voxel), 27 csontos GLB-modell a public/models/ mappában; a játék a GLTFLoaderrel tölti be, és csontforgatással mozgatja. A modelleket a tools/model-pipeline Python-szkriptjei készítik (a petike-a-parkban projekt rig.py-ja alapján); a GLB-t ne szerkeszd kézzel, hanem a tools/model-pipeline/figures.py figuraleírását írd át, és generáld újra:

```powershell
pip install -r tools/model-pipeline/requirements.txt
python tools/model-pipeline/figures.py
```

A kezdőképernyő téli és nyári képét (public/images/start-winter.webp, start-summer.webp) a játék saját motorja rajzolja, külső képanyag nincs bennük. Ha a szán, az épületek vagy a téli téma kinézete változik, készítsd el újra. A szkript lefuttatja a buildet, és telepített Chrome-ot (vagy CHROME_PATH-ot) használ. A kamera, az időpont, a fény és a furgon helye a tools/start-image/render.mjs elején állítható.

```powershell
npm run start-image
```

Ha a modellek nem töltődnek be, a játék a régi kockás figurákkal fut tovább.

## Hangok

A hangok többségét a játék WebAudio-val szintetizálja. Egyetlen kivétel a télapó „Hohohó”-ja: `public/sounds/hohoho.ogg`, a BigSoundBank „Santa Claus, Oh Oh Oh #4” felvétele (#2077, Joseph Sardin, https://bigsoundbank.com/santa-claus-oh-oh-oh-4-s2077.html). Licence CC0 1.0 (közkincs), forrásmegjelölés nélkül is terjeszthető.

## Publikálás (GitHub Pages)

**Játszd online:** https://seniorroland.github.io/2connect-game/ (az első kiadás után). A Pages-oldal a böngészőben saját, a helyi 127.0.0.1:5173-tól független mentést használ.

A játék statikus oldal (a `dist/` mappa), ezért a GitHub Pages közvetlenül kiszolgálja. A `vite.config.js`-ben `base: "./"` van, így a projekt-alútvonalon (`/2connect-game/`) is működik.

- **Kiadás verzió-tagre:** a [.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml) csak akkor fut, ha a `main` ágra verzió-tag kerül (3 jegyű verzió, például `v0.4.0`, egyezzen a `package.json` verziójával): `npm ci` → `npm run build` → a `dist/` feltöltése → kiadás. A sima push a `main`-re vagy a `develop`-ra nem ad ki semmit. A lépések: [CLAUDE.md – Verzió kiadása](CLAUDE.md#verzió-kiadása).
- **Egyszeri beállítás a repóban:** *Settings → Pages → Source: **GitHub Actions***, valamint *Settings → Environments → github-pages → Deployment branches and tags*: tag-szabály `v*` (különben a GitHub csak a `main` ágról enged kiadást).
- Ág-rend: fejlesztés `feature/*` → `develop` → kiadás: `develop` → `main`, majd verzió-tag a `main`-en (ez indítja a kiadást).

## Merre tovább?

- [Játékos kézikönyv](docs/JATEK.md) – első bekötés, osztás, irányítás, javítás.
- [Fejlesztői leírás](docs/ARCHITEKTURA.md) – fájlok, állapot, hálózat, grafika, mentés.
- [Tesztelés és továbbfejlesztés](docs/FEJLESZTES.md) – ellenőrzőlista, hibakeresés, javasolt feladatok.
- [Claude Code projektutasítás](CLAUDE.md) – a gyökérben indítsd a telepített Claude Code-ot a `claude` paranccsal. A játék futtatásához erre nincs szükség.

A Three.js 0.187.0 verzió a petike-a-parkban projekttel egyezik. MIT licence a THREE-LICENSE.txt fájlban és a node_modules/three/LICENSE fájlban található. A saját játék nyilvános terjesztési feltételeiről a tulajdonos dönt.
