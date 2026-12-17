function tray() {
  view = "tray";
  let n = node(sel),
    a = incoming(n).flatMap(fib),
    b = out(n).flatMap(fib);
  n.sp.forEach((s, i) => {
    b.push("D" + (i + 1));
    for (let j = 1; j <= s; j++) a.push("D" + (i + 1) + "·" + j);
  });
  function ports(arr, k) {
    return arr
      .map((f) => {
        let used = n.links.some((l) => l[k] == f),
          col =
            ["#429aff", "#ff9623", "#54dc72", "#b47a48", "#aaa", "#fff"][
              +f.split("Sz")[1] - 1
            ] || "#f1cf47";
        return (
          '<button id="' +
          f +
          '" style="--color:' +
          col +
          '" class="' +
          (chosen == f ? "on" : "") +
          '" onclick="port(this.id,' +
          k +
          ')" draggable="true" ondragstart="chosen=this.id;event.dataTransfer.setData(\'text/plain\',this.id)" ondragover="event.preventDefault()" ondrop="event.preventDefault();port(this.id,' +
          k +
          ')">' +
          (used
            ? "× "
            : live.has(signalKey(n, f)) &&
                !(f[0] == "C" && !k && incoming(n)[0]?.bad)
              ? "● "
              : "") +
          f +
          "</button>"
        );
      })
      .join("");
  }
  panel(
    "Kötéstálca · " + sel,
    "<p>Húzd a bal oldali szálat a jobb oldalira, vagy kattints rájuk sorban. × bontja a kötést. P = pászma, Sz = szál, D = osztó.</p>" +
      sizes
        .map((s, i) =>
          btn("＋ 1:" + s + " (" + g.bag[i] + ")", "install(" + i + ")"),
        )
        .join("") +
      "<p>" +
      n.sp.map((s, i) => "D" + (i + 1) + " • 1:" + s).join("　") +
      '</p><div class="tray"><svg></svg><div>Betáp / osztókimenet' +
      ports(a, 0) +
      "</div><div>Kimenő szál / osztóbemenet" +
      ports(b, 1) +
      "</div></div>",
  );
  let svg = ui.querySelector("svg"),
    r = svg.getBoundingClientRect();
  svg.innerHTML = n.links
    .map(([f, t]) => {
      let p = $(f).getBoundingClientRect(),
        q = $(t).getBoundingClientRect();
      return (
        '<line x1="' +
        (p.right - r.left) +
        '" y1="' +
        (p.top + 19 - r.top) +
        '" x2="' +
        (q.left - r.left) +
        '" y2="' +
        (q.top + 19 - r.top) +
        '" stroke="#52efcb" stroke-width="3"/>'
      );
    })
    .join("");
}
function install(i) {
  if (g.bag[i]) {
    g.bag[i]--;
    node(sel).sp.push(sizes[i]);
    save();
    tray();
  }
}
function port(f, k) {
  let n = node(sel),
    j = n.links.findIndex((l) => l[k] == f);
  if (j >= 0) {
    n.links.splice(j, 1);
    chosen = "";
  } else if (!k) chosen = f;
  else if (
    chosen &&
    chosen[0] + f[0] != "DD" &&
    !n.links.some((l) => l[0] == chosen) &&
    [...incoming(n).flatMap(fib)]
      .concat(
        n.sp.flatMap((s, i) =>
          Array.from({ length: s }, (_, j) => "D" + (i + 1) + "·" + (j + 1)),
        ),
      )
      .includes(chosen)
  ) {
    n.links.push([chosen, f]);
    chosen = "";
  }
  trace();
  save();
  tray();
}
