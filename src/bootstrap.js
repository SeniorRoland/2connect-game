try {
  ({ g, me, van, angle, hand, start, mode } = JSON.parse(localStorage.field3));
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
