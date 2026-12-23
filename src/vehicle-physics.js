import { VAN } from "./van.js";
// throttle, steering: −1…1; a billentyű mindig a szélső érték, a kar részleges is.
export function vehicleStep(speed, steer, throttle, steering, dt) {
  const approach = (value, target, amount) =>
    value < target
      ? Math.min(value + amount, target)
      : Math.max(value - amount, target);
  steer = approach(steer, steering * 0.48, 1.8 * dt);
  if (throttle) {
    let opposing = speed * throttle < -0.001;
    speed = approach(
      speed,
      opposing ? 0 : throttle * (throttle > 0 ? 1.35 : 0.65),
      (opposing ? 3 : 1.2) * dt,
    );
  } else speed = approach(speed, 0, 0.9 * dt);
  return {
    speed,
    steer,
    turn: ((speed * Math.tan(steer)) / VAN.wheelbase) * dt,
  };
}
