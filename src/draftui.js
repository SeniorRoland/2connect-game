// A térképes tervezés felülete: panel a bal alsó sarokban, kattintás és a
// tervezett vonalak a térképen. A szabályok a draft.js-ben vannak.
import { G, c, cv, sizes, types, ui } from "./state.js";
import { node } from "./network.js";
import { btn, save, say } from "./runtime.js";
import { touchWords } from "./touchmode.js";
import { distance, metresUp } from "./span.js";
import {
  PLAN_COLORS,
  mapHit,
  mapPoint,
  setDraftLayer,
  sideWidth,
} from "./map.js";
import {
  addSplitter,
  draft,
  draftBoxes,
  draftClear,
  draftClick,
  draftEmpty,
  draftRemove,
  draftSummary,
  dropBuilt,
  dropSplitter,
} from "./draft.js";

let box = null,
  shown = "",
  mouse = null, // az egér helye a térképen (előnézeti vonal)
  sure = false; // a törlés megerősítésre vár
export function toggleDraft() {
  G.draftOn = !G.draftOn;
  G.draftFrom = null;
  G.planLayer = false;
  mouse = null;
  sure = false;
  dropBuilt();
}
export function setDraftType(k) {
  G.draftType = k;
}
export function planSplitter(size, add) {
  if (!G.draftFrom) return;
  (add ? addSplitter : dropSplitter)(G.draftFrom, size);
  save();
}
export function clearDraft() {
  if (!sure) return void (sure = true);
  sure = false;
  draftClear();
  save();
}
// A tervező mód billentyűi a térképen; igaz, ha kezelte.
export function draftKey(k) {
  if (k == "p") toggleDraft();
  else if (G.draftOn && /^[1-4]$/.test(k)) setDraftType(k - 1);
  else return false;
  return true;
}
// A kattintás helyéhez legközelebbi tervezett szakasz (8 képponton belül).
function lineAt(x, y) {
  let best = null,
    near = 8;
  for (const e of draft().edges) {
    const a = mapPoint(node(e.a)),
      b = mapPoint(node(e.b)),
      dx = b.x - a.x,
      dy = b.y - a.y,
      t = Math.max(
        0,
        Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)),
      ),
      d = Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
    if (d < near) [best, near] = [e, d];
  }
  return best;
}
export function draftPointer(x, y) {
  sure = false;
  const n = mapHit(x, y);
  if (n) {
    const error = draftClick(n);
    if (error) say(error);
  } else {
    const e = lineAt(x, y);
    if (e) draftRemove(e);
    else G.draftFrom = null;
  }
  save();
}
function panelHtml() {
  if (!G.draftOn)
    return btn(
      draftEmpty()
        ? "Tervezés · P"
        : "Tervezés · P (" + draft().edges.length + " szakasz)",
      "toggleDraft",
    );
  const s = draftSummary(),
    from = G.draftFrom && node(G.draftFrom),
    list = (from && draft().splitters[from.id]) || [],
    type = (t, k) =>
      btn(
        '<i style="--c:' + PLAN_COLORS[k] + '"></i>' + t.join("×"),
        "setDraftType",
        k,
      ).replace(
        "<button",
        '<button aria-pressed="' + ((G.draftType || 0) == k) + '"',
      );
  return (
    '<div class="draft-head"><b>Tervezés</b>' +
    btn('<span aria-hidden="true">×</span>', "toggleDraft").replace(
      "<button",
      '<button title="Tervezés befejezése" aria-label="Tervezés befejezése"',
    ) +
    '</div><div class="draft-row">' +
    types.map(type).join("") +
    "</div><p>" +
    (from
      ? "Innen: <b>" +
        from.id +
        "</b>. Kattints a következő pontra. " +
        from.id +
        " újra: elengedés."
      : "Kattints a kiindulópontra (KP vagy betáplált pont). Tervezett vonalra kattintva törlöd.") +
    "</p>" +
    (from && from.t != "K"
      ? '<div class="draft-row"><span>Osztó:</span>' +
        sizes.map((z) => btn("+ 1:" + z, "planSplitter", z, true)).join("") +
        "</div>" +
        (list.length
          ? '<div class="draft-row"><span>Itt:</span>' +
            list.map((z) => btn("1:" + z + " ×", "planSplitter", z)).join("") +
            "</div>"
          : "")
      : "") +
    (draftEmpty()
      ? ""
      : "<h3>Terved: " +
        s.count +
        " szakasz · " +
        s.length +
        " m</h3><table>" +
        s.rows
          .map(
            (r) =>
              "<tr" +
              (r.need > r.have ? ' class="warn"' : "") +
              "><td>" +
              r.name +
              "</td><td>" +
              r.need +
              "</td><td>van " +
              r.have +
              (r.need > r.have ? " – kevés" : "") +
              "</td></tr>",
          )
          .join("") +
        "</table>" +
        btn(sure ? "Biztosan törlöd?" : "Terv törlése", "clearDraft"))
  );
}
export function setupDraft(listen) {
  box = document.createElement("div");
  box.id = "draft";
  box.hidden = true;
  document.body.append(box);
  listen(box);
  setDraftLayer(drawDraft, drawDraftMarks);
  const active = () => G.view == "map" && G.draftOn && ui.hidden;
  cv.addEventListener("click", (e) => {
    if (active()) draftPointer(e.clientX, e.clientY);
  });
  cv.addEventListener("pointermove", (e) => {
    mouse = active() ? { x: e.clientX, y: e.clientY } : null;
  });
}
// Képkockánként; a térkép bezárása a tervező módot is befejezi.
export function renderDraft() {
  if (!box) return;
  const visible = G.view == "map" && ui.hidden && !G.dezso && !G.heist;
  if (G.view != "map" && G.draftOn) {
    G.draftOn = false;
    G.draftFrom = null;
    mouse = null;
    cv.style.cursor = "default";
  }
  if (visible) cv.style.cursor = G.draftOn ? "crosshair" : "default";
  box.hidden = !visible;
  if (!visible) return;
  box.style.width = G.draftOn ? sideWidth(240) + "px" : "";
  const html = panelHtml();
  if (html == shown) return;
  shown = html;
  box.classList.toggle("on", !!G.draftOn);
  box.innerHTML = touchWords(html);
}
// A terv a térképen: szaggatott, típusszínű vonalak, doboz- és osztójelek,
// tervezés közben a pontok és a készülő szakasz előnézete.
export function drawDraft() {
  const line = (a, b) => {
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    },
    d = draft();
  c.save();
  c.textAlign = "center";
  if (G.draftOn) {
    c.fillStyle = "#1f2d3d";
    for (const n of G.g.nodes) {
      const p = mapPoint(n);
      c.beginPath();
      c.arc(p.x, p.y, 4, 0, 2 * Math.PI);
      c.fill();
    }
  }
  c.setLineDash([9, 6]);
  c.lineWidth = 4;
  for (const e of d.edges) {
    c.strokeStyle = PLAN_COLORS[e.k];
    line(mapPoint(node(e.a)), mapPoint(node(e.b)));
  }
  const from = G.draftOn && G.draftFrom && node(G.draftFrom);
  if (from && mouse) {
    const p = mapPoint(from),
      over = mapHit(mouse.x, mouse.y),
      q = over ? mapPoint(over) : mouse;
    c.globalAlpha = 0.6;
    c.strokeStyle = PLAN_COLORS[G.draftType || 0];
    line(p, q);
    c.globalAlpha = 1;
  }
  c.setLineDash([]);
  c.restore();
}
// A dobozok és osztók a feliratok fölött, hogy azok ne takarják el.
export function drawDraftMarks() {
  const d = draft();
  c.save();
  c.textAlign = "center";
  c.fillStyle = "#1f2d3d";
  for (const id of draftBoxes()) {
    const p = mapPoint(node(id));
    c.fillRect(p.x - 5, p.y + 12, 10, 8);
  }
  for (const [id, list] of Object.entries(d.splitters)) {
    const p = mapPoint(node(id)),
      text = list.map((z) => "1:" + z).join(" "),
      w = c.measureText(text).width + 8;
    c.fillStyle = "#ffd23f";
    c.fillRect(p.x - w / 2, p.y + 12, w, 18);
    c.fillStyle = "#1f2d3d";
    c.fillText(text, p.x, p.y + 26);
  }
  if (G.draftOn && G.draftFrom) {
    const from = node(G.draftFrom),
      p = mapPoint(from),
      over = mouse && mapHit(mouse.x, mouse.y);
    // a célpont távolsága az egér mellett
    if (over && over.id != from.id) {
      const text = metresUp(distance(from, over)) + " m",
        w = c.measureText(text).width + 10;
      c.fillStyle = "#1f2d3d";
      c.fillRect(mouse.x + 14, mouse.y - 30, w, 20);
      c.fillStyle = "white";
      c.fillText(text, mouse.x + 14 + w / 2, mouse.y - 15);
    }
    c.strokeStyle = "#a021b8";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(p.x, p.y, 17, 0, 2 * Math.PI);
    c.stroke();
  }
  c.restore();
}
