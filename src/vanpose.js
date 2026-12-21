// A szerelőautó helyzete a terepen és a vezető FPS-nézete (mellékhatás nélkül).
import { VAN } from "./van.js";
import { groundH } from "./terrain.js";

// A furgon helyzete a terepen: a közepe alatti talajmagasság és a bólintás
// (orral fel pozitív) az orr és a far alatti talaj különbségéből, 0,6-os
// tengelytávon mérve. A modell (vehicle.js) és az FPS-kamera is ezt használja.
export function vanPose({ x, y, a }) {
  const c = Math.cos(a),
    s = Math.sin(a),
    dh = groundH(x + 0.3 * c, y + 0.3 * s) - groundH(x - 0.3 * c, y - 0.3 * s);
  return { h: groundH(x, y), pitch: dh ? Math.atan2(dh, 0.6) : 0 };
}
// A vezető szeme FPS-ben: a vezetőülés a karosszéria helyi koordinátáiban
// (előre, jobbra, fel), a bólintással elforgatva; a nézet dőlése (tilt,
// lefelé pozitív) a játékos nézetdőléséből a bólintással csökken, így rámpán
// a kamera a fülkével együtt dől. Oldalra nézve (lookAngle) a bólintásnak csak
// a nézés irányába eső része számít.
export function driverView(van, lookPitch, lookAngle = van.a) {
  const { h, pitch } = vanPose(van),
    [f, side] = VAN.driver,
    c = Math.cos(van.a),
    s = Math.sin(van.a),
    fw = f * Math.cos(pitch) - VAN.eye * Math.sin(pitch);
  return {
    x: van.x + fw * c + side * s,
    y: van.y + fw * s - side * c,
    h: h + f * Math.sin(pitch) + VAN.eye * Math.cos(pitch),
    tilt: lookPitch - pitch * Math.cos(lookAngle - van.a),
  };
}
