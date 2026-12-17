# 2Connect | Terepszolgálat

Magyar nyelvű, egyjátékos, voxelgrafikás optikai hálózatépítő szimulátor. A 0.4.0 a 2Connect-FPS-4 prototípus fejlesztői kiadása. A Node.js a fejlesztői kiszolgálót, a csomagolást és a teszteket futtatja. A játék a böngészőben fut. Nincs adatbázis, felhasználói fiók vagy külső API.

## Gyorsindítás Windows alatt

A ZIP teljes tartalmát bontsd ki írható könyvtárba. A projekt gyökerében, a package.json mellett indíts terminált. A kipróbált környezet Node.js 24.24.0 és npm 11.21.3. A projektben megadott alsó határ Node.js 22.12. WebGL-képes asztali Chrome vagy Edge, billentyűzet és egér ajánlott.

```powershell
node --version
npm.cmd ci
npm.cmd run dev
```

Nyisd meg a [helyi játékot](http://127.0.0.1:5173/). Mentés után frissítsd az oldalt. A kiszolgáló kérésenként újra összeállítja a HTML-t. Leállítás Ctrl+C. Foglalt port esetén állítsd be a `$env:PORT = "5180"` változót indítás előtt. Más porton a böngésző külön mentést használ. Linuxon és macOS-en az npm.cmd helyett npm használható.

**Azonnali játék** – a ZIP tartalmazza a kész dist/index.html fájlt is. Ez internet és Node.js nélkül megnyitható. A src/index.html fejlesztői sablon, közvetlenül nem használható. Az első npm ci internetkapcsolatot vagy megfelelő gyorsítótárat igényel.

## Parancsok

| Parancs | Eredmény |
|---|---|
| npm ci | Pontos függőségek a lockfájlból, a meglévő node_modules újratelepül |
| npm start vagy npm run dev | Kiszolgálás a helyi gépen |
| npm test | Hálózati és inventorilogikai tesztek a Node beépített tesztfuttatójával |
| npm run test:browser | Új build és fej nélküli Chrome-próba |
| npm run build | Önálló dist/index.html, a korábbi kimenet felülíródik |
| npm run format | Prettier átírja a forrást, szkripteket, teszteket és a package.json-t |

A böngészőteszt alapértelmezésben telepített Chrome-ot keres. Másik Chromium esetén PowerShellben például `$env:CHROME_PATH = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`, majd `npm.cmd run test:browser`. A playwright-core nem tölt le böngészőt.

## Merre tovább?

- [Játékos kézikönyv](docs/JATEK.md) – első bekötés, osztás, irányítás, javítás.
- [Fejlesztői leírás](docs/ARCHITEKTURA.md) – fájlok, állapot, hálózat, grafika, mentés.
- [Tesztelés és továbbfejlesztés](docs/FEJLESZTES.md) – ellenőrzőlista, hibakeresés, javasolt feladatok.
- [Claude Code projektutasítás](CLAUDE.md) – a gyökérben indítsd a telepített Claude Code-ot a `claude` paranccsal. A játék futtatásához erre nincs szükség.

A Three.js 0.160.0 verzió a korábbi prototípussal egyezik. MIT licence a THREE-LICENSE.txt fájlban és a generált HTML-ben található. A saját játék nyilvános terjesztési feltételeiről a tulajdonos dönt.
