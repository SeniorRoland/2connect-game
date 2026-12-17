try {
  ({ g, me, van, angle, hand, start, mode } = JSON.parse(localStorage.field3));
  let oldGeometry = g.townGeometry != 2;
  upgradeTown();
  if (g.treeLayout != 1) plantTrees();
  else cleanTrees();
  for (let [p, radius] of oldGeometry
    ? [
        [me, 0.41],
        [van, 0.62],
      ]
    : []) {
    let blocked = (point) =>
      g.nodes.some(
        (n) =>
          "HK".includes(n.t) &&
          Math.hypot(n.x - point.x, n.y - point.y) < radius,
      );
    if (blocked(p)) {
      let original = { x: p.x, y: p.y },
        found = false;
      for (let r = 0.1; r <= 2 && !found; r += 0.1)
        for (let i = 0; i < 32; i++) {
          let candidate = {
            x: original.x + r * Math.cos((i * Math.PI) / 16),
            y: original.y + r * Math.sin((i * Math.PI) / 16),
          };
          if (
            Math.abs(candidate.x) < 5.65 &&
            Math.abs(candidate.y) < 5.65 &&
            !blocked(candidate)
          ) {
            Object.assign(p, candidate);
            found = true;
            break;
          }
        }
    }
  }
  ensureInventory();
  for (let n of g.nodes || []) {
    n.links ||= [];
    n.sp ||= [];
    n.splitters ||= [];
    n.tray ||= {
      left: null,
      right: null,
      filter: "all",
      collapsed: [],
      tableFilter: false,
    };
    n.history ||= [];
  }
  trace();
  hide();
} catch {
  fresh(8);
  g.boxes = 24;
  save();
}
mode = 2;
cv.onwheel = (e) => {
  if (mode == 2)
    scale = Math.max(0.95, Math.min(4, scale + Math.sign(e.deltaY) * 0.18));
};
setInterval(save, 2000);
requestAnimationFrame(frame);
