// 3D szálkötés-tálca: Three.js jelenet a kirendezésből, kattintás és kamera.
// A buildTrayScene/hitAction Node-ból is fut (DOM nélkül); a mountTray3d
// és a webglAvailable csak böngészőben.
import * as THREE from "three";
import { trayLayout, layoutBounds } from "./tray3dlayout.js";

const COL = {
  bg: 0x1b2228,
  jacket: 0x7a7f85,
  jacketEnd: 0x4d5257,
  free: 0xf4f4f4,
  cut: 0x202020,
  chosen: 0xffd23f,
  hover: 0xffe98a,
  splitter: 0xd9dee2,
  portIn: 0x6fcf6f,
  portOut: 0xc9d2d8,
};
const R = {
  tube: 0.022,
  fiber: 0.004,
  end: 0.013,
  endHit: 0.02,
  link: 0.006,
  linkHit: 0.02,
  port: 0.014,
  portHit: 0.026,
};
const LINK_LIFT = 0.08; // a kötés a néző felé ível, a szálak fölé

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// A kötés görbéje: köbös Bézier, a vezérlőpontok a néző felé emelve.
// Kerülőpontokkal (l.via) vízszintes érintőjű ívek láncolata, a kerülő szakasz
// a néző felé emelve.
export function linkCurve(l) {
  if (l.via?.length) {
    const lift = (p) => [p[0], p[1], p[2] + LINK_LIFT];
    const pts = [l.a, ...l.via.map(lift), l.b],
      path = new THREE.CurvePath();
    for (let i = 1; i < pts.length; i++) path.add(hCurve(pts[i - 1], pts[i]));
    return path;
  }
  const c0 = l.ctrl[0],
    c1 = l.ctrl[1];
  return new THREE.CubicBezierCurve3(
    v3(l.a),
    v3([c0[0], c0[1], c0[2] + LINK_LIFT]),
    v3([c1[0], c1[1], c1[2] + LINK_LIFT]),
    v3(l.b),
  );
}

// Vízszintes érintőjű köbös görbe két pont között.
function hCurve(a, b) {
  const d = (b[0] - a[0]) / 2;
  return new THREE.CubicBezierCurve3(
    v3(a),
    v3([a[0] + d, a[1], a[2]]),
    v3([b[0] - d, b[1], b[2]]),
    v3(b),
  );
}

export function buildTrayScene(layout) {
  const scene = new THREE.Scene();
  const res = new Set(); // minden létrehozott geometria/anyag/textúra
  const track = (r) => (res.add(r), r);
  const geoCache = new Map(),
    matCache = new Map();
  const geo = (key, make) => {
    if (!geoCache.has(key)) geoCache.set(key, track(make()));
    return geoCache.get(key);
  };
  const mat = (color, opts = {}) => {
    const key = `${color}|${JSON.stringify(opts)}`;
    if (!matCache.has(key))
      matCache.set(
        key,
        track(new THREE.MeshLambertMaterial({ color, ...opts })),
      );
    return matCache.get(key);
  };
  const hitMat = mat(0, { visible: false }); // láthatatlan, de raycastol
  const hoverMat = mat(COL.hover, {
    emissive: COL.hover,
    emissiveIntensity: 0.6,
  });
  scene.background = new THREE.Color(COL.bg);
  scene.userData.res = res;
  scene.userData.hoverMat = hoverMat;

  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(0.6, 1.5, 2);
  scene.add(sun);

  // kattintható elem: láthatatlan, nagyobb cél, benne a látható test
  const target = (hitGeo, look, data) => {
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.userData = data;
    look.userData.baseMat = look.material;
    hit.add(look);
    return hit;
  };

  // köpeny
  for (const c of layout.cables) {
    const sx = c.side ? 1 : -1;
    const g = geo(`cab${c.radius}|${c.length}`, () =>
      new THREE.CylinderGeometry(c.radius, c.radius, c.length, 24).rotateZ(
        Math.PI / 2,
      ),
    );
    const m = new THREE.Mesh(g, mat(COL.jacket));
    m.position.set(c.x + (sx * c.length) / 2, c.y, c.z);
    scene.add(m);
    // a blankolt vég sötétebb gyűrűje
    const rg = geo(`ring${c.radius}`, () =>
      new THREE.CylinderGeometry(
        c.radius * 1.04,
        c.radius * 1.04,
        0.02,
        24,
      ).rotateZ(Math.PI / 2),
    );
    const ring = new THREE.Mesh(rg, mat(COL.jacketEnd));
    ring.position.set(c.x + sx * 0.01, c.y, c.z);
    scene.add(ring);
  }

  // pászmacsövek
  for (const t of layout.tubes) {
    const curve = hCurve(t.from, t.to);
    const g = track(new THREE.TubeGeometry(curve, 16, R.tube, 8));
    // a cső kattintható (dupla kattintás: nyit/csuk, húzás: pászma–pászma)
    const hg = track(new THREE.TubeGeometry(curve, 16, R.tube * 2.2, 6));
    scene.add(
      target(hg, new THREE.Mesh(g, mat(t.color)), {
        kind: "tube",
        key: t.side + "-P" + t.p,
        side: t.side,
        p: t.p,
      }),
    );
    // összecsukva zárt, kerek vég
    const cap = new THREE.Mesh(
      geo("cap", () => new THREE.SphereGeometry(R.tube, 12, 8)),
      mat(t.color),
    );
    if (t.collapsed) cap.scale.setScalar(1.5);
    cap.position.copy(v3(t.to));
    scene.add(cap);
  }

  // szálak és szálvégek
  const endGeo = geo("end", () => new THREE.SphereGeometry(R.end, 12, 8)),
    endHitGeo = geo("endHit", () => new THREE.SphereGeometry(R.endHit, 8, 6)),
    termGeo = geo("term", () => new THREE.BoxGeometry(0.009, 0.04, 0.022));
  for (const e of layout.ends) {
    const p = [e.x, e.y, e.z],
      root = e.root || p;
    // a cső végéből rövid S-ívvel szétválnak, aztán párhuzamosan futnak
    const knee = [root[0] + (p[0] - root[0]) * 0.45, p[1], p[2]];
    const curve = new THREE.CurvePath();
    curve.add(hCurve(root, knee));
    curve.add(new THREE.LineCurve3(v3(knee), v3(p)));
    const fg = track(new THREE.TubeGeometry(curve, 16, R.fiber, 5));
    scene.add(new THREE.Mesh(fg, mat(e.color)));
    const color = e.chosen
      ? COL.chosen
      : e.state == "cut"
        ? COL.cut
        : e.state == "bound"
          ? e.color
          : COL.free;
    // vágott szál: kábellezáró, fektetett T (a szál a szára, a végén keresztléc)
    const term = e.state == "cut" && !e.chosen;
    const look = new THREE.Mesh(
      term ? termGeo : endGeo,
      e.chosen
        ? mat(color, { emissive: color, emissiveIntensity: 0.7 })
        : term
          ? mat(TERM_COLOR, { emissive: TERM_COLOR, emissiveIntensity: 0.35 })
          : mat(color),
    );
    if (term) look.userData.terminator = true;
    if (e.chosen) look.scale.setScalar(1.5);
    const hit = target(endHitGeo, look, {
      kind: "fiber",
      id: e.id,
      side: e.side,
      chosen: !!e.chosen,
    });
    hit.position.set(e.x, e.y, e.z);
    scene.add(hit);
  }

  // osztók: doboz (felirat csak böngészőben) és portok
  for (const s of layout.splitters || []) {
    const w = s.x1 - s.x0,
      h = s.top - s.bottom;
    const box = new THREE.Mesh(
      track(new THREE.BoxGeometry(w, h, 0.05)),
      mat(COL.splitter),
    );
    box.position.set((s.x0 + s.x1) / 2, (s.top + s.bottom) / 2, 0);
    scene.add(box);
    const label = makeLabel(s.label, track);
    if (label) {
      label.position.set((s.x0 + s.x1) / 2, s.top + 0.035, 0);
      scene.add(label);
    }
  }
  const portGeo = geo("port", () =>
      new THREE.CylinderGeometry(R.port, R.port, 0.04, 12).rotateZ(Math.PI / 2),
    ),
    portHitGeo = geo(
      "portHit",
      () => new THREE.SphereGeometry(R.portHit, 8, 6),
    );
  for (const p of layout.ports) {
    const look = new THREE.Mesh(
      portGeo,
      p.chosen
        ? mat(COL.chosen, { emissive: COL.chosen, emissiveIntensity: 0.7 })
        : mat(p.kind == "in" ? COL.portIn : COL.portOut),
    );
    if (p.chosen) look.scale.setScalar(1.5);
    // a port a doboz oldalából áll ki
    look.position.x = p.kind == "in" ? 0.005 : -0.005;
    const hit = target(portHitGeo, look, { kind: "port", id: p.id });
    hit.position.set(p.x, p.y, p.z);
    scene.add(hit);
  }

  // kötések: köbös Bézier-cső, a néző felé emelve
  for (const l of layout.links) {
    const curve = linkCurve(l);
    const tube = track(new THREE.TubeGeometry(curve, 32, R.link, 6));
    let look;
    if (l.colors) {
      // csúcsszínek a cső mentén: a végpontok színe közti átmenet
      const ca = new THREE.Color(l.colors[0]),
        cb = new THREE.Color(l.colors[1]),
        ring = 6 + 1,
        n = tube.attributes.position.count,
        arr = new Float32Array(n * 3),
        c = new THREE.Color();
      for (let v = 0; v < n; v++) {
        c.copy(ca).lerp(cb, Math.floor(v / ring) / 32);
        arr.set([c.r, c.g, c.b], v * 3);
      }
      tube.setAttribute("color", new THREE.BufferAttribute(arr, 3));
      look = new THREE.Mesh(tube, mat("#ffffff", { vertexColors: true }));
    } else look = new THREE.Mesh(tube, mat(l.color));
    const hit = target(
      track(new THREE.TubeGeometry(curve, 16, R.linkHit, 5)),
      look,
      { kind: "link", index: l.index },
    );
    scene.add(hit);
  }
  return scene;
}

// Felirat CanvasTexture-rel; DOM nélkül (Node) nincs felirat.
function makeLabel(text, track) {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 64;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.fillStyle = "rgba(0,0,0,0)";
  g.clearRect(0, 0, 256, 64);
  g.font = "bold 40px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#e8edf0";
  g.fillText(text, 128, 34);
  const tex = track(new THREE.CanvasTexture(cv));
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = track(
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    }),
  );
  return new THREE.Mesh(track(new THREE.PlaneGeometry(0.2, 0.05)), m);
}

// A jelenet minden erőforrásának felszabadítása (egyszer mindegyik).
export function disposeScene(scene) {
  const res = scene?.userData?.res;
  if (!res) return;
  for (const r of res) r.dispose();
  res.clear();
  scene.clear();
}

// A raycast-találatokból a kattintási cél: a legközelebbi szálvég/port,
// ha nincs, a legközelebbi kötés (a kötés vastag célcsöve ne nyelje el
// a végén ülő szálvéget vagy portot).
export function pickTarget(hits) {
  let link = null;
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.kind) o = o.parent;
    if (!o) continue;
    if (o.userData.kind != "link") return o;
    link ??= o;
  }
  return link;
}

export function hitAction(d) {
  if (!d) return null;
  if (d.kind == "fiber") return ["trayPort", d.id, d.side];
  if (d.kind == "port") return ["trayPort", d.id, 2];
  if (d.kind == "link") return ["trayRemoveLink", d.index];
  return null;
}

// Dupla kattintás: a pászmacsövön nyit/csuk; máshol nincs művelet.
export function dblAction(d) {
  return d?.kind == "tube" ? ["trayPaszma", d.key] : null;
}

// Húzás forrásról célra: szál/port → szál/port kötés, pászma → pászma 1:1.
export function dragAction(a, b) {
  if (!a || !b || a === b) return null;
  const end = (d) =>
    d.kind == "fiber" ? [d.id, d.side] : d.kind == "port" ? [d.id, 2] : null;
  const ea = end(a),
    eb = end(b);
  if (ea && eb) return ea[0] == eb[0] ? null : ["trayLink", ...ea, ...eb];
  if (a.kind == "tube" && b.kind == "tube" && a.side != b.side)
    return ["trayPaszmaPair", a.side, a.p, b.side, b.p];
  return null;
}

let glOk = null;
export function webglAvailable() {
  if (glOk !== null) return glOk;
  if (typeof document === "undefined") return (glOk = false);
  try {
    const cv = document.createElement("canvas");
    const gl = cv.getContext("webgl2") || cv.getContext("webgl");
    glOk = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    glOk = false;
  }
  return glOk;
}

// élő (fel nem szabadított) 3D nézetek száma – a tesztek ezt figyelik
let live = 0;
export const tray3dLive = () => live;

// ennyi ms-on belüli második kattintás dupla kattintás (nincs kötés/bontás)
// a vágott szál kábellezárójának színe (a 2D „vágott” jelöléssel egyező)
const TERM_COLOR = "#ffb347";
export const DBL_MS = 260;

const FOV = 35,
  BASE_PITCH = 12, // enyhén felülről
  MAX_ROT = 25,
  ZOOM_MIN = 0.45,
  ZOOM_MAX = 2.5;

// A tálca 3D nézete a konténerben. A state a trayLayout bemenete.
// A vászon mérete: a magasság a szélességből (kért magasság nélkül),
// így a konténer magassága (és párnázása) nem hat vissza rá.
export function canvasSize(width, height) {
  const w = Math.round(width) || 600;
  const h = height > 0 ? Math.round(height) : Math.round(w * 0.6);
  return { w, h: height > 0 ? h : Math.min(560, Math.max(200, h)) };
}

// opts.height: rögzített vászonmagasság (px); nélküle a szélesség 0,6-szorosa.
// opts.onRender: minden kirajzolás után hívódik (a kamera ekkor már a helyén).
export function mountTray3d(container, state, onAction, opts = {}) {
  let host = container;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.className = "tray3d-canvas";
  // a játék globális canvas-szabálya (absolute, inset 0) itt nem kell
  canvas.style.position = "relative";
  canvas.style.inset = "auto";
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.touchAction = "none";
  host.appendChild(canvas);
  live++;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 50);
  const ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  const view = { yaw: 0, pitch: 0, zoom: 1, panX: 0, panY: 0 };
  // húzásos kötés közben a forrástól az egérig futó gumiszál
  const band = new THREE.Line(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(6), 3),
    ),
    new THREE.LineBasicMaterial({ color: COL.hover }),
  );
  band.renderOrder = 10;
  band.material.depthTest = false;
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
    onPlane = new THREE.Vector3();
  let worldPerPx = 0.003;
  let scene = null,
    bounds = null,
    layout = null,
    hover = null,
    drag = null,
    frame = 0;

  let lastW = -1;
  const size = () => {
    // a vászon a tartalomdoboz szélességét veszi fel (width: 100%)
    const { w, h } = canvasSize(
      canvas.clientWidth || host.clientWidth,
      opts.height,
    );
    if (w == lastW) return false;
    lastW = w;
    renderer.setSize(w, h, false);
    canvas.style.height = h + "px";
    camera.aspect = w / h;
    return true;
  };
  const place = () => {
    const b = bounds,
      w = b.maxX - b.minX + 0.2,
      h = b.maxY - b.minY + 0.2,
      t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist =
      Math.max(h / 2 / t, w / 2 / (t * camera.aspect)) * 1.05 * view.zoom;
    const yaw = THREE.MathUtils.degToRad(view.yaw),
      pitch = THREE.MathUtils.degToRad(BASE_PITCH + view.pitch);
    const cx = (b.minX + b.maxX) / 2 + view.panX,
      cy = (b.minY + b.maxY) / 2 + view.panY;
    // középső gombos pásztázáshoz: világegység képpontonként
    worldPerPx = (2 * dist * t) / (canvas.clientHeight || 300);
    camera.position.set(
      cx + dist * Math.sin(yaw) * Math.cos(pitch),
      cy + dist * Math.sin(pitch),
      dist * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(cx, cy, 0);
    camera.updateProjectionMatrix();
  };
  const render = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!scene) return;
      place();
      renderer.render(scene, camera);
      // a panel a vászon fölötti elemeket (pl. a szálmenüt) ehhez igazítja
      opts.onRender?.();
    });
  };
  const build = (st) => {
    if (scene) disposeScene(scene);
    hover = null;
    layout = trayLayout(st);
    bounds = layoutBounds(layout);
    scene = buildTrayScene(layout);
    render();
  };

  const pick = (ev) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    ndc.set(
      ((ev.clientX - r.left) / r.width) * 2 - 1,
      -((ev.clientY - r.top) / r.height) * 2 + 1,
    );
    place();
    ray.setFromCamera(ndc, camera);
    // a rajzolás rAF-ban jön; a mátrixok a raycasthoz is kellenek
    scene.updateMatrixWorld();
    ray.ray.intersectPlane(plane, onPlane);
    return pickTarget(ray.intersectObjects(scene.children, true));
  };
  const showBand = (from, to) => {
    const a = band.geometry.attributes.position;
    a.setXYZ(0, from.x, from.y, from.z);
    a.setXYZ(1, to.x, to.y, to.z);
    a.needsUpdate = true;
    if (scene && band.parent !== scene) scene.add(band);
    render();
  };
  const hideBand = () => {
    if (band.parent) band.parent.remove(band);
    render();
  };
  const setHover = (o) => {
    if (o === hover) return;
    const look = (x) => x?.children[0];
    if (hover && look(hover))
      look(hover).material = look(hover).userData.baseMat;
    hover = o;
    if (hover && look(hover)) look(hover).material = scene.userData.hoverMat;
    canvas.style.cursor = hover ? "pointer" : "";
    render();
  };

  // bal gomb: kattintás vagy húzásos kötés; jobb: forgatás; középső: pásztázás
  // érintés: két ujj nagyít és tol, egy ujj üres helyről tol
  const fingers = new Map();
  let pinch = null;
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return {
      gap: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };
  const onDown = (ev) => {
    if (ev.pointerType == "touch") {
      fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (fingers.size == 2) {
        drag = null;
        hideBand();
        pinch = { ...spread(), view: { ...view } };
      }
      if (fingers.size > 1) return;
    }
    let src = null,
      from = null;
    if (ev.button == 0 && scene) {
      src = pick(ev);
      if (src && src.userData.kind == "link") src = null;
      if (src) from = onPlane.clone();
    }
    drag = {
      x: ev.clientX,
      y: ev.clientY,
      b: ev.button,
      moved: false,
      src,
      from,
      ...view,
    };
    if (ev.button != 0) ev.preventDefault();
    canvas.setPointerCapture?.(ev.pointerId);
  };
  const onMove = (ev) => {
    if (fingers.has(ev.pointerId))
      fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch) {
      if (fingers.size < 2) return;
      const now = spread();
      view.zoom = THREE.MathUtils.clamp(
        (pinch.view.zoom * pinch.gap) / now.gap,
        ZOOM_MIN,
        ZOOM_MAX,
      );
      view.panX = pinch.view.panX - (now.x - pinch.x) * worldPerPx;
      view.panY = pinch.view.panY + (now.y - pinch.y) * worldPerPx;
      render();
      return;
    }
    if (drag) {
      const dx = ev.clientX - drag.x,
        dy = ev.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.b == 2) {
        const c = (v) => THREE.MathUtils.clamp(v, -MAX_ROT, MAX_ROT);
        view.yaw = c(drag.yaw - dx * 0.25);
        view.pitch = c(drag.pitch + dy * 0.25);
        render();
        return;
      }
      const slide = ev.pointerType == "touch" && !drag.src && drag.moved;
      if (drag.b == 1 || slide) {
        view.panX = drag.panX - dx * worldPerPx;
        view.panY = drag.panY + dy * worldPerPx;
        render();
        return;
      }
      if (drag.b == 0 && drag.src && drag.moved && scene) {
        const o = pick(ev);
        setHover(o && o.userData.kind != "link" ? o : null);
        showBand(drag.from, onPlane);
        return;
      }
    }
    if (scene) setHover(pick(ev));
  };
  // A pointerup csak a húzást zárja; a művelet a click-re jön, kis késéssel,
  // hogy a dupla kattintás (nézet alaphelyzetbe) ne kössön és ne bontson.
  let tap = false,
    pending = 0;
  const cancelPending = () => {
    if (pending) clearTimeout(pending);
    pending = 0;
  };
  const onUp = (ev) => {
    fingers.delete(ev.pointerId);
    if (pinch) {
      // a kétujjas mozdulat végén a megmaradó ujj ne kössön
      if (!fingers.size) pinch = null;
      drag = null;
      tap = false;
      return;
    }
    const d = drag;
    drag = null;
    tap = !!d && !d.moved && d.b == 0 && ev.button == 0;
    if (d?.b == 0 && d.src && d.moved && scene) {
      hideBand();
      const act = dragAction(d.src.userData, pick(ev)?.userData);
      if (act) onAction(...act);
    }
  };
  const onClick = (ev) => {
    const ok = tap;
    tap = false;
    if (ev.detail > 1) return cancelPending();
    if (!ok || !scene) return;
    const act = hitAction(pick(ev)?.userData);
    cancelPending();
    if (act)
      pending = setTimeout(() => {
        pending = 0;
        onAction(...act);
      }, DBL_MS);
  };
  const onLeave = () => {
    if (drag) return; // a rögzített mutató a vásznon kívül is húz
    if (scene) setHover(null);
  };
  const onWheel = (ev) => {
    ev.preventDefault();
    view.zoom = THREE.MathUtils.clamp(
      view.zoom * Math.exp(ev.deltaY * 0.001),
      ZOOM_MIN,
      ZOOM_MAX,
    );
    render();
  };
  const resetView = () => {
    view.yaw = view.pitch = view.panX = view.panY = 0;
    view.zoom = 1;
    render();
  };
  // dupla kattintás: a pászmacsövön nyit/csuk, üres helyen alaphelyzet
  const onDbl = (ev) => {
    cancelPending();
    const act = ev && scene ? dblAction(pick(ev)?.userData) : null;
    if (act) onAction(...act);
    else resetView();
  };
  const noMenu = (ev) => ev.preventDefault();

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("dblclick", onDbl);
  canvas.addEventListener("contextmenu", noMenu);

  let ro = null;
  if (typeof ResizeObserver != "undefined") {
    // csak szélességváltozásra méretez újra (nincs visszacsatolás)
    ro = new ResizeObserver(() => {
      if (size()) render();
    });
    ro.observe(host);
  }
  size();
  build(state);

  // világpont → kliens-koordináta (a vászon mostani téglalapjából)
  const project = (p) => {
    if (!layout) return null;
    place();
    const r = canvas.getBoundingClientRect(),
      v = new THREE.Vector3(p[0], p[1], p[2]).project(camera);
    return {
      x: r.left + ((v.x + 1) / 2) * r.width,
      y: r.top + ((1 - v.y) / 2) * r.height,
    };
  };
  let disposed = false;
  return {
    update(st) {
      build(st);
    },
    // új konténerbe költözik (a panel újrarajzolásakor), a nézet megmarad
    moveTo(c) {
      if (c === host) return;
      ro?.unobserve(host);
      host = c;
      host.appendChild(canvas);
      ro?.observe(host);
      lastW = -1;
      size();
      render();
    },
    resetView,
    viewState: () => ({ ...view }),
    // hibakereséshez és böngészőteszthez: szálvég/port és kötés képernyőpontja
    screenPoint(id) {
      const e =
        layout?.ends.find((x) => x.id == id) ||
        layout?.ports.find((x) => x.id == id);
      return e ? project([e.x, e.y, e.z]) : null;
    },
    screenPointOfTube(key) {
      const tb = layout?.tubes.find((x) => x.side + "-P" + x.p == key);
      return tb
        ? project(hCurve(tb.from, tb.to).getPoint(0.5).toArray())
        : null;
    },
    screenPointOfLink(index) {
      const l = layout?.links.find((x) => x.index == index);
      return l ? project(linkCurve(l).getPoint(0.5).toArray()) : null;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      live--;
      cancelPending();
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      ro?.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("dblclick", onDbl);
      canvas.removeEventListener("contextmenu", noMenu);
      if (scene) disposeScene(scene);
      scene = null;
      band.geometry.dispose();
      band.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
