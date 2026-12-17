let people = [],
  populationMap;
function clearPath(p, self) {
  return (
    dist(p, van) > 0.58 &&
    dist(p, me) > (ride ? 0.58 : 0.29) &&
    !people.some((o) => o !== self && dist(o, p) < 0.36) &&
    !g.trees.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 0.43) &&
    !g.nodes.some((n) =>
      "HK".includes(n.t)
        ? Math.abs(n.x - p.x) < 0.55 && Math.abs(n.y - p.y) < 0.55
        : dist(n, p) < 0.29,
    )
  );
}
function walk(dt) {
  if (populationMap !== g) {
    populationMap = g;
    people = [];
    for (let i = 0; i < 6; i++) {
      let axis = i % 2 ? "y" : "x",
        cross = i % 2 ? "x" : "y",
        origin = i % 2 ? -3 : 0;
      let o = {
        axis,
        origin,
        [cross]: (Math.floor(i / 2) - 1) * 3 + (i % 2 ? -0.31 : 0.31),
        dir: i % 2 ? -1 : 1,
        kind: [0, 1, 0, 2, 0, 0][i],
        speed: [0.21, 0.26, 0.18, 0.29, 0.22, 0.19][i],
        pause: 0,
      };
      for (let j of [1.5, 0.57, 2.43, 1, 2]) {
        o[axis] = origin + j;
        if (clearPath(o, o)) {
          people.push(o);
          break;
        }
      }
    }
  }
  if (view != "play") return;
  for (let o of people) {
    o.moving = false;
    if ((o.pause -= dt) > 0) continue;
    let a = o.axis,
      p = { ...o, [a]: o[a] + o.dir * dt * o.speed };
    if (p[a] < o.origin + 0.52 || p[a] > o.origin + 2.48 || !clearPath(p, o)) {
      o.dir *= -1;
      o.pause = 0.65 + Math.random() * 1.5;
    } else {
      o[a] = p[a];
      o.moving = true;
    }
  }
}
function life(t) {
  for (let [i, o] of people.entries()) {
    let { x, y, kind } = o,
      m = modelAt(
        x,
        y,
        (o.axis == "y" ? Math.PI / 2 : 0) + (o.dir < 0 ? Math.PI : 0),
      ),
      step = o.moving ? 0.03 * sin(t * 7 + i) : 0;
    let k = kind == 1 ? 0xdf8734 : 0x935335;
    m(0, 0, 0.005, 0.111, 0.063, 0.003, 0x4b6068);
    if (!kind) {
      for (let s of [-1, 1]) {
        m(step * s, 0.031 * s, 0.01, 0.024, 0.024, 0.118, 0x314769);
        m(-step * s, 0.069 * s, 0.14, 0.02, 0.018, 0.092, 0xf1ba8c);
      }
      m(
        0,
        0,
        0.127,
        0.046,
        0.057,
        0.118,
        [0xd84350, 0x697ada, 0xffb536, 0x07a695][i % 4],
      );
      m(0, 0, 0.244, 0.041, 0.046, 0.081, 0xf4bf91);
      m(-0.006, 0, 0.309, 0.047, 0.05, 0.035, 0x543b32);
    } else {
      let h = kind == 1 ? 0.064 : 0.093;
      for (let s of [-1, 1])
        for (let q of [-1, 1])
          m(
            q * (h * 0.77 + s * step * 0.45),
            s * 0.03,
            0.009,
            0.014,
            0.012,
            h,
            k,
          );
      m(0, 0, h, h * 1.17, 0.045, 0.067, k);
      m(h, 0, h + 0.04, 0.044, 0.045, 0.077, k);
      for (let s of [-1, 1]) {
        m(h, s * 0.031, h + 0.11, 0.017, 0.013, 0.028, 0x50342b);
        m(h + 0.045, s * 0.023, h + 0.081, 0.005, 0.007, 0.009, 0x201e23);
      }
      m(h + 0.055, 0, h + 0.045, 0.023, 0.024, 0.027, 0xffdfbf);
      m(
        -h * 1.22,
        0.025 * sin(t * 6),
        h + 0.04,
        0.015,
        0.014,
        kind == 1 ? 0.103 : 0.062,
        k,
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    let a = t * 0.25 + i * 2.39,
      m = modelAt(3.9 * cos(a), 3.7 * sin(a), a + Math.PI / 2),
      h = 1.27 + 0.18 * sin(a * 3);
    m(0, 0, h, 0.067, 0.028, 0.045, 0xfff8df);
    m(0.07, 0, h + 0.02, 0.024, 0.023, 0.04, 0x284456);
    for (let s of [-1, 1]) {
      m(0, s * 0.06, h + 0.025, 0.031, 0.039, 0.025, 0xe7f4ff);
      m(
        0,
        s * 0.113,
        h + 0.028 + 0.04 * sin(t * 10 + i),
        0.026,
        0.03,
        0.028,
        0x385170,
      );
    }
  }
}
