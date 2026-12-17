function fresh(count) {
  g = {
    town:
      pick(["Berek", "Nyír", "Dió", "Fenyő", "Kő"]) +
      pick(["liget", "falva", "háza", "patak"]),
    nodes: [],
    edges: [],
    serial: 0,
    stock: [30, 22, 18, 14],
    split: [14, 10, 6],
    bag: [0, 0, 0],
    splitFBT: [14, 10, 6],
    carried: {
      cables: [0, 0, 0, 0],
      boxes: [0],
      splitters: [
        [0, 0, 0],
        [0, 0, 0],
      ],
    },
    tool: 2,
    trees: [],
    boxes: 24,
    repairs: 0,
  };
  let add = (t, x, y) =>
    g.nodes.push({
      t,
      x,
      y,
      id: t + (t == "K" ? "" : 1 + g.nodes.filter((n) => n.t == t).length),
      roof: pick(["#c45538", "#516580", "#df7940", "#487a88"]),
      links: [],
      box: false,
      sp: [],
      splitters: [],
      tray: {
        left: null,
        right: null,
        filter: "all",
        collapsed: [],
        tableFilter: false,
      },
      history: [],
    });
  add("K", -5, 0);
  let lots = [];
  for (let x of [-3, 0, 3])
    for (let y of [-3, 0, 3]) {
      add("O", x, y);
      if (Math.random() < 0.65) add("A", x + 0.82, y);
      for (let a of [-1, 1])
        for (let b of [-1, 1]) lots.push([x + a * 0.88, y + b * 0.9]);
    }
  if (!g.nodes.some((n) => n.t == "A")) add("A", 0.82, 0);
  while (lots.length) {
    let [x, y] = lots.splice(Math.floor(Math.random() * lots.length), 1)[0];
    if (count-- > 0) add("H", x, y);
    else g.trees.push([x, y, 0.6 + Math.random() * 0.6]);
  }
  for (let j = 0; j < 28; j++) {
    let a = pick([-1, 1]) * (4.45 + Math.random() * 0.33),
      b = Math.random() * 8 - 4;
    g.trees.push(
      j % 2
        ? [a, b, 0.6 + Math.random() * 0.6]
        : [b, a, 0.6 + Math.random() * 0.6],
    );
  }
  sel = "K";
  view = "home";
  start = null;
  dx = dy = rot = 0;
  z = 1;
  init();
}
