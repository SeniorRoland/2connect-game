# Szereplők csontvázzal mozgatott 3D modellekkel – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A szerelő és a négy emberi járókelő kódból generált, kockás (4 cm-es voxel), 27 csontos GLB-modell lesz, amelyet a játék a Petyus módján tölt be és mozgat (séta, állás, a szerelő guggolása); az állatok és a tartalék kockás figurák maradnak.

**Architecture:** Python-pipeline (`tools/model-pipeline`, a Petyus `rig.py`-ja + új `voxel.py` és `figures.py`) → `public/models/*.glb` (a tárolóba kerülnek). A játékban `src/rig.js` (a Petyus `rigs.js` csontkezelésének átvétele, Y-felfelé modelltérben) és `src/characters.js` (betöltés, elhelyezés a Z-felfelé világban, animáció, láthatóság) a `world3` jelenetbe teszi a figurákat; a kockás rajzolás csak addig fut, amíg nincsenek betöltve.

**Tech Stack:** Python 3 + numpy, pygltflib; three 0.187.0 (`three/addons/loaders/GLTFLoader.js`), Vite 8, `node --test`, playwright-core.

**Spec:** `docs/superpowers/specs/2026-12-17-kamera-szereplok-design.md` (2. rész: Szereplők)

## Global Constraints

- Ág: `feature/szereplok` (a develop-ból, a kamera már benne van). Develop-ba olvasztás és push csak kérésre.
- Figurák: szerelő (narancs láthatósági mellény fényvisszaverő csíkkal, sötétkék munkanadrág, sárga sisak, munkacipő) és négy járókelő eltérő magassággal, testalkattal, ruhaszínnel és hajjal; voxelméret `S = 0.04` m; minden csont-határ (landmark) `S` többszöröse.
- Csontváz: a Petyus `rig.py` `skeleton()` 27 csontja Mixamo-nevekkel (`mixamorig:Hips` …), T-pózban.
- Méret a világban: `METER = 0.18` egység/méter (a modell méterben készül).
- A modell Y-felfelé, a 2Connect világ Z-felfelé, three-pozíció `(x, −y, h)`; a modell előre iránya +Z.
- Mozgás csontforgatással kódból (nincs animációs klip). A szerelő arca a `G.facing`-et követi (már megvan).
- Guggolás: amíg `G.view == "tray"`, és 1 s-ig egy olyan E után, amely ténylegesen megváltoztatja a játékállapotot.
- FPS nézetben és autóban a szerelő modellje rejtett. Az állatok a mostani kockás rajzolásnál maradnak.
- Tartalék: betöltésig vagy betöltési hibánál a mostani kockás figurák rajzolódnak; a Node-tesztek modellek nélkül futnak.
- A `field3` mentés nem változik. Mellékhatás csak `setup…` függvényben; a logikai modulok Node-ból importálhatók.
- A GLB-k `./models/…` relatív úton töltődnek (`import.meta.env.BASE_URL`), almappából is.

## Review Focus

1. **Betöltési hiba vagy lassú betöltés:** a játék azonnal indul kockás figurákkal, hiba nélkül – Task 3 teszt (a modellkérések elutasítva).
2. **Nézetváltások:** V (FPS) és autó közben a szerelő modellje rejtett, kiszálláskor újra látszik a helyén – Task 3 teszt.
3. **Járókelők száma és pályaváltás:** új pálya (Újrakezdés) után a modellek az új járókelőkhöz igazodnak, nem maradnak régi helyen – Task 3 teszt.
4. **Talajhoz igazítás és irány:** a figurák talpa a talajon (nem lebeg, nem süllyed), arcuk a haladás irányába néz – Task 2 (transzformáció) és Task 3 (befoglaló doboz) teszt.
5. **Teljesítmény:** a modellek nem lassítják érezhetően a képkockákat – Task 4 mérés (képkockaidő modellekkel és nélkülük).

---

### Task 1: Modell-pipeline és a generált figurák

**Files:**
- Create: `tools/model-pipeline/rig.py` (a Petyus `C:/work/projects/petike-a-parkban/tools/model-pipeline/rig.py` másolata, generátor-felirat „2Connect figures”), `tools/model-pipeline/voxel.py`, `tools/model-pipeline/figures.py`, `tools/model-pipeline/requirements.txt` (`numpy`, `pygltflib`)
- Create (generált): `public/models/szerelo.glb`, `public/models/jarokelo1.glb` … `jarokelo4.glb`
- Test: `tests/figures.test.mjs`

**Interfaces:**
- Produces: öt GLB a `public/models/`-ban; mindegyik egy skinnelt mesh `COLOR_0`, `JOINTS_0`, `WEIGHTS_0` attribútummal, egy skin 27 joint-tal, Mixamo-nevű csontokkal, T-pózban, talp y = 0-n, előre +Z.
- `voxel.py`: `FACES` (a Petyus `tpose.py`-ból), `box(vox, x0, x1, y0, y1, z0, z1, color)` (méterben, a rácsra illesztve), `greedy(vox, keyfn, offs)` és `bone_at(p, c)` (a Petyus `rebuild.py`-ból, `OFFS` paraméterként).
- `figures.py`: `FIGURES` szótár (név → landmarkok + testleírás), `build(name) -> path`; futtatás: `python tools/model-pipeline/figures.py` → mind az öt GLB. Minden csúcs egyetlen csonthoz tartozik (súly 1, a lapjának csontja – `greedy.bones`), így a JS-oldali merevítés nem bont szét semmit.

- [ ] **Step 1: Bukó teszt (`tests/figures.test.mjs`)** – a GLB-t Node-ban, three nélkül olvassa (12 bájtos fejléc, `glTF` mágia, 2-es verzió, első chunk JSON):

```js
const NAMES = ["szerelo", "jarokelo1", "jarokelo2", "jarokelo3", "jarokelo4"];
test("a figurák GLB-i 27 csontos, színezett, skinnelt modellek", () => {
  for (const name of NAMES) {
    const { json } = readGlb(`public/models/${name}.glb`);
    assert.equal(json.skins.length, 1);
    assert.equal(json.skins[0].joints.length, 27);
    const names = json.skins[0].joints.map((i) => json.nodes[i].name);
    for (const b of ["Hips", "Head", "LeftUpLeg", "RightLeg", "LeftArm", "RightForeArm", "LeftFoot"])
      assert.ok(names.includes("mixamorig:" + b), name + ": " + b);
    const attrs = json.meshes[0].primitives[0].attributes;
    for (const a of ["POSITION", "NORMAL", "COLOR_0", "JOINTS_0", "WEIGHTS_0"]) assert.ok(a in attrs);
    const pos = json.accessors[attrs.POSITION];
    assert.ok(Math.abs(pos.min[1]) < 0.001, name + " talpa y=0");
  }
});
test("a figurák magassága eltér, a szerelő 1,80 m", () => {
  const h = NAMES.map((n) => { const { json } = readGlb(`public/models/${n}.glb`); return json.accessors[json.meshes[0].primitives[0].attributes.POSITION].max[1]; });
  assert.ok(Math.abs(h[0] - 1.8) < 0.05);
  assert.equal(new Set(h.slice(1).map((v) => v.toFixed(2))).size, 4);
  for (const v of h.slice(1)) assert.ok(v > 1.55 && v < 1.95);
});
test("a GLB-k együtt 1 MB alatt maradnak", () => {
  const total = NAMES.reduce((s, n) => s + statSync(`public/models/${n}.glb`).size, 0);
  assert.ok(total < 1_000_000, total + " bájt");
});
```

- [ ] **Step 2:** Run: `node --test tests/figures.test.mjs` – Expected: FAIL (`ENOENT … public/models/szerelo.glb`).

- [ ] **Step 3: Pipeline és figurák.** A `figures.py` dobozokból (`box`) rakja össze a testeket T-pózban (karok vízszintesen ±X-en), majd a Petyus `rebuild.py` végén lévő lépéseket követi: `greedy` → `rig.skeleton(c)` → súlyok (minden csúcs a lapja csontjához, 1,0) → `rig.write_skinned(...)`, anyag: `Material(name=<név>, pbrMetallicRoughness=PbrMetallicRoughness(baseColorFactor=[1,1,1,1], metallicFactor=0, roughnessFactor=1))`. Színek a járókelőknél a mostani `life()` palettái (ing `0xd84350, 0x697ada, 0xffb536, 0x07a695`, bőr `0xf4bf91, 0xc98d68, 0x9c6a4d, 0xe7b08c`, haj `0x543b32, 0x292c33, 0x71533c, 0x342b28`), magasság 1,62 / 1,70 / 1,78 / 1,90 m. Szerelő: 1,80 m, mellény `0xff8126` vízszintes `0xf4ffbf` csíkkal, nadrág `0x203654`, sisak `0xffcc34`, bőr `0xe5ab82`, cipő `0x2b2b2b`. Futtasd: `python tools/model-pipeline/figures.py`.

- [ ] **Step 4:** Run: `npm test` – Expected: PASS, 40 teszt (37 + 3).

- [ ] **Step 5: Commit**

```bash
git add tools/model-pipeline public/models tests/figures.test.mjs
git commit -m "Figurák: Python-pipeline és öt generált, csontozott voxelmodell"
```

### Task 2: Csontkezelés és szereplő-logika

**Files:**
- Create: `src/rig.js` (a Petyus `src/rigs.js` `rigFromSkinned`, `rigidArms`, `fillJoints`, `capArms`, `appendCaps`, `liftShoulders`, `resetPose`, `animWalk` átvétele; a `charMat` `MeshLambertMaterial({ vertexColors: true, side: DoubleSide })`), `src/characters.js`, `tests/characters.test.mjs`
- Modify: `src/main.js` (`charactersModule`, `rigModule` a `window.__game`-be)

**Interfaces:**
- `src/rig.js`: `rigFromSkinned(gltf, cfg = { scale: 1 }) -> rig` (`rig.root`, `rig.inner`, `rig.hip[2]`, `rig.knee[2]`, `rig.sh[2]`, `rig.elbow[2]`, `rig.apply()`, `rig.hipH`, `rig.height`), `resetPose(rig)`, `animWalk(rig, phase, amt, swing = 0.6)`.
- `src/characters.js` (betöltéskor nincs mellékhatás):
  - `METER = 0.18`
  - `placeFigure(holder: THREE.Object3D, x, y, heading)` – `holder.position = (x, −y, 0)`; forgatás úgy, hogy a modell Y-tengelye a világ +Z, a modell +Z (előre) a játék `heading` iránya `(cos h, sin h)`, three-ban `(cos h, −sin h, 0)`; méret `METER`.
  - `stepRate(speedWorld) -> number` – `Math.min(9, speedWorld / METER * 4.4)` rad/s.
  - `crouchTarget(view, workUntil, now) -> 0 | 1` – 1, ha `view == "tray"` vagy `now < workUntil`.
  - `poseCrouch(rig, k)` – guggolás `k` ∈ 0…1 mértékben: csípő előre, térd hajlik, a test lejjebb, a talp a talajon marad; kar kissé előre (nyúlás).
  - `markWork(fn, now = performance.now())` – lefuttatja `fn`-t; ha `JSON.stringify([G.g, G.hand, G.start])` megváltozott, `G.workUntil = now + 1000`; visszaadja `fn` eredményét.

- [ ] **Step 1: Bukó tesztek (`tests/characters.test.mjs`)** – `installDom()` után importálja a `state.js`, `town.js`, `characters.js`-t és a `three`-t:

```js
test("placeFigure: talp a talajon, a modell előre-iránya a játékbeli heading", () => {
  const h = new THREE.Object3D();
  for (const a of [0, Math.PI / 2, 2.5]) {
    placeFigure(h, 1, 2, a);
    h.updateMatrixWorld(true);
    const o = new THREE.Vector3(0, 0, 0).applyMatrix4(h.matrixWorld);
    const f = new THREE.Vector3(0, 0, 1).applyMatrix4(h.matrixWorld).sub(o).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyMatrix4(h.matrixWorld).sub(o);
    close(o.x, 1); close(o.y, -2); close(o.z, 0);
    close(f.x, Math.cos(a)); close(f.y, -Math.sin(a)); close(f.z, 0);
    close(up.z, METER); close(up.x, 0); close(up.y, 0);
  }
});
test("stepRate: lépésütem a sebességből, felső korláttal", () => {
  close(stepRate(0.2), (0.2 / 0.18) * 4.4);
  assert.equal(stepRate(0.95), 9);
  assert.equal(stepRate(0), 0);
});
test("crouchTarget: kötéstálcánál és munka után 1 másodpercig", () => {
  assert.equal(crouchTarget("tray", 0, 5000), 1);
  assert.equal(crouchTarget("play", 5500, 5000), 1);
  assert.equal(crouchTarget("play", 5000, 5000), 0);
  assert.equal(crouchTarget("map", 0, 5000), 0);
});
test("markWork: csak állapotváltoztató művelet után", () => {
  town.fresh(8);
  G.workUntil = 0;
  markWork(() => {}, 100);
  assert.equal(G.workUntil, 0);
  markWork(() => { G.hand = "Kábel 1×1"; }, 100);
  assert.equal(G.workUntil, 1100);
  assert.equal(markWork(() => 7, 200), 7);
});
```

- [ ] **Step 2:** Run: `node --test tests/characters.test.mjs` – Expected: FAIL (`Cannot find module '../src/characters.js'`).

- [ ] **Step 3:** Valósítsd meg a `src/rig.js`-t (átvétel, a `V3` helyett `THREE.Vector3`) és a `src/characters.js` fenti függvényeit; a `poseCrouch` szögei a kivitelezőre maradnak (Task 3 tesztje rögzíti a hatást). Kösd be a `main.js` `window.__game`-jébe.

- [ ] **Step 4:** Run: `npm test` – Expected: PASS, 44 teszt.

- [ ] **Step 5: Commit**

```bash
git add src/rig.js src/characters.js src/main.js tests/characters.test.mjs
git commit -m "Csontkezelés és szereplő-logika: elhelyezés, lépésütem, guggolás"
```

### Task 3: Betöltés és bekötés a játékba

**Files:**
- Modify: `src/characters.js` (`setupCharacters()`, `updateCharacters(dt)`), `src/main.js` (`setupCharacters()` hívása a többi `setup…` után), `src/loop.js` (`updateCharacters(dt)` a `walk(dt)` után, a kamera előtt), `src/renderer.js` (a szerelő kockás rajzolása csak `!G.figures` esetén), `src/population.js` (`life()`: az emberi járókelők kockás rajzolása csak `!G.figures` esetén; az állatok maradnak), `src/keyboard.js` (az E művelet `markWork(...)`-ba csomagolva), `src/loop.js` (izometrikus gyalogos sebesség csillapítva), `tests/browser.mjs`

**Interfaces:**
- Consumes: Task 2 összes exportja, Task 1 GLB-i.
- Produces:
  - `setupCharacters(): Promise<void>` – `GLTFLoader` `loadAsync(import.meta.env.BASE_URL + "models/<név>.glb")` mind az ötre; siker esetén `G.figures = { worker, people: [4 rig] }` (mindegyik egy `holder` csoportban a `world3`-ban); hiba esetén `console.warn` és `G.figures` marad `null`.
  - Izometrikus gyaloglás (`loop.js`): `G.walkSpeed` a `0.95 · (van bemenet ? 1 : 0)` felé csillapodik (k = 10, a camera.js `damp`-jával); a lépés `G.walkSpeed · dt` a `G.angle` irányába, így indulás gyorsulva, elengedés után rövid kifutás. FPS és autó nem változik. A `G.walkSpeed` nem mentődik.
  - `updateCharacters(dt)` – `G.figures` nélkül nem tesz semmit. A szerelő: `placeFigure(holder, G.me.x, G.me.y, G.facing)`, látható, ha `G.mode == 2 && !G.ride`; séta, ha `G.walkSpeed > 0.05` (lépésütem `stepRate(G.walkSpeed)`), különben állás; guggolás `k` → `crouchTarget(G.view, G.workUntil, performance.now())` felé csillapítva (k ≈ 8). A járókelők: a `G.people` emberi (`kind == 0`) elemei sorrendben kapják a 4 modellt; `heading = o.heading + (o.dir < 0 ? π : 0)` csillapítva (k ≈ 9); séta, ha `o.moving` (`stepRate(o.speed)`); a nem használt modellek rejtettek.

- [ ] **Step 1: Bukó böngészőtesztek (`tests/browser.mjs`)** – a fő oldalon, a meglévő esetek után:

```js
await page.waitForFunction(() => figures !== null && figures !== undefined, null, { timeout: 15000 });
const fig = await page.evaluate(() => {
  const box = (r) => new THREE.Box3().setFromObject(r.root);
  mode = 2; ride = false; view = "play";
  updateCharacters(0.016);
  const humans = people.filter((p) => !p.kind);
  return {
    workerVisible: figures.worker.root.parent.visible,
    workerAt: [figures.worker.root.parent.position.x, -figures.worker.root.parent.position.y],
    me: [me.x, me.y],
    feet: box(figures.worker).min.z,
    height: box(figures.worker).max.z - box(figures.worker).min.z,
    peopleAt: humans.map((p, i) => Math.hypot(figures.people[i].root.parent.position.x - p.x, -figures.people[i].root.parent.position.y - p.y)),
  };
});
assert.ok(fig.workerVisible);
close(fig.workerAt[0], fig.me[0], 1e-6); close(fig.workerAt[1], fig.me[1], 1e-6);
assert.ok(Math.abs(fig.feet) < 0.01, "talp: " + fig.feet);
close(fig.height, 1.8 * 0.18, 0.02);
assert.ok(fig.peopleAt.every((d) => d < 1e-6));
```

Továbbá ugyanitt:
- **Gyorsulás és kifutás:** szabad helyen, járókelők félretéve: W lenyomva 60 ms után a `walkSpeed` 0,2…0,7 között; 400 ms után > 0,9; elengedés után 50 ms-mal a szerelő még halad (`me` változik), 600 ms után `walkSpeed < 0.01`. A meglévő `isoMoves` négy-plusz-egy irányos esete változatlanul teljesül.
- **Séta:** W lenyomva 300 ms → `figures.worker.hip[0].rotation.x != 0`; elengedve 1 s → `Math.abs(...) < 0.02`.
- **Guggolás:** `view = "tray"`, 600 ms → a szerelő befoglaló dobozának magassága ≤ 0,7 × álló magasság, talp `|min.z| < 0.01`; `hide()` után 800 ms → magasság ≥ 0,95 × álló.
- **Munka utáni guggolás:** `markWork(() => (hand = "Kábel 1×1"))` → 300 ms múlva magasság ≤ 0,8 × álló; `markWork(() => {})` után `workUntil` nem változik.
- **Rejtés:** `mode = 1` → `figures.worker.root.parent.visible === false`; `mode = 2; ride = true` → `false`; `ride = false` → `true`.
- **Pályaváltás:** `fresh(8); populationMap = null; walk(0); updateCharacters(0.016)` → a modellek az új emberi járókelők helyén.
- **Kockás rajzolás kikapcsol:** `testHooks.cube`-bal gyűjtve egy `scene()` hívás alatt nincs `0xff8126` (mellény) színű kocka.
- **Tartalék (új oldal):** `page.route("**/models/**", (r) => r.abort())`, betöltés után 2 s: `figures == null`, nincs `pageerror`, és egy `scene()` alatt van `0xff8126` színű kocka (a kockás szerelő).

- [ ] **Step 2:** Run: `npm run test:browser` – Expected: FAIL a `figures` várakozásnál (timeout).

- [ ] **Step 3: Bekötés** a fenti Interfaces szerint. A `GLTFLoader` importja csak a `characters.js` `setupCharacters()`-ében használt (`import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"` a modul tetején megengedett, mert betöltéskor nem fut).

- [ ] **Step 4:** Run: `npm test && npm run build && npm run test:browser` – Expected: 44 Node-teszt PASS, build OK (a `dist/models/` öt GLB-vel), böngészőteszt `… OK`.

- [ ] **Step 5: Commit**

```bash
git add src/characters.js src/main.js src/loop.js src/renderer.js src/population.js src/keyboard.js tests/browser.mjs
git commit -m "Szereplők bekötése: modellek betöltése, séta, guggolás, rejtés, tartalék"
```

### Task 4: Dokumentáció, kézi próba, teljesítmény

**Files:**
- Modify: `README.md` (projektszerkezet: `tools/model-pipeline`, `public/models`; a figurák újragenerálása: `pip install -r tools/model-pipeline/requirements.txt`, `python tools/model-pipeline/figures.py`), `docs/ARCHITEKTURA.md` (forrástérkép: `rig.js`, `characters.js`; a szereplők rajzolása és tartaléka), `docs/FEJLESZTES.md` (tesztmátrix: `figures.test.mjs`, `characters.test.mjs`, a böngészőteszt új esetei), `CLAUDE.md` (Megőrzendő működés: a figurák a pipeline-ból jönnek, a GLB-t nem kézzel szerkesztjük; tartalék kockás figurák)

- [ ] **Step 1:** Szöveges ellenőrzés: `grep -n "figures.py" README.md docs/FEJLESZTES.md CLAUDE.md` – Expected: mindháromban találat; `grep -n "characters.js" docs/ARCHITEKTURA.md` – találat.

- [ ] **Step 2: Teljesítménymérés** a buildelt változaton (a böngészőteszt kiszolgálójával vagy `npm run preview`-val, látható böngészőpanelben): 5 s átlagos képkockaidő modellekkel és a modellkérések letiltásával; mindkét érték a ledgerbe. Elfogadás: a modellekkel mért átlag legfeljebb 20%-kal nagyobb.

- [ ] **Step 3: Kézi próba** (fejlesztői szerver; mentés előtte el, a végén ugyanabban a szinkron szkriptben vissza): séta négy irányba és szabad szögnél, járókelők séta és visszafordulás, kötéstálca megnyitása és bezárása (guggolás), kábelrögzítés E-vel (rövid guggolás), V és autó (rejtés). Látvány: talaj, arányok, színek. Eredmény a ledgerbe.

- [ ] **Step 4:** Run: `npm test && npm run build && npm run test:browser` – Expected: mind PASS.

- [ ] **Step 5: Commit**

```bash
git add README.md docs/ARCHITEKTURA.md docs/FEJLESZTES.md CLAUDE.md
git commit -m "Szereplők: dokumentáció és modell-pipeline leírás"
```
