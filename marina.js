export const capacity = 1000;
export const label = (n) =>
  String.fromCharCode(65 + Math.floor(n / 50)) +
  "-" +
  String((n % 50) + 1).padStart(2, "0");
export const side = (n) => (n % 2 === 0 ? 1 : -1);

// Index only occupied spaces. Fill each fairway from the middle out.
export function allocate(boats) {
  const marinas = new Map();
  for (const b of boats) {
    if (b.end) continue;
    if (!marinas.has(b.to)) marinas.set(b.to, { used: new Set(), queue: [] });
    const { used, queue } = marinas.get(b.to);
    if (
      Number.isInteger(b.berth) &&
      b.berth >= 0 &&
      b.berth < capacity &&
      !used.has(b.berth)
    )
      used.add(b.berth);
    else queue.push(b);
  }
  for (const { used, queue } of marinas.values()) {
    let cursor = 0;
    for (const b of queue) {
      while (cursor < capacity) {
        const i = 50 * Math.floor(cursor / 50) + ((cursor + 24) % 50);
        cursor++;
        if (!used.has(i)) {
          b.berth = i;
          used.add(i);
          break;
        }
      }
    }
  }
}
export const spawn = () => ({ x: 0, z: 30, yaw: 0, speed: 0, hit: false });
export const keys = { forward: 1, reverse: 2, left: 4, right: 8, brake: 16 };
export function tick(p, input, berth) {
  // Fixed 50 ms steps, metres and radians. Thrusters can rotate at rest.
  const throttle = Number(!!(input & 1)) - Number(!!(input & 2));
  const target = input & 16 ? 0 : throttle > 0 ? 2.55 : throttle < 0 ? -1.3 : 0;
  const rate = input & 16 ? 0.18 : throttle ? 0.058 : 0.038;
  const speed = p.speed + Math.max(-rate, Math.min(rate, target - p.speed));
  let yaw =
    p.yaw + ((Number(!!(input & 8)) - Number(!!(input & 4))) * Math.PI) / 90;
  // Heading assist gently straightens the last few degrees when the helm is released.
  const correction =
    Math.atan2(Math.cos(yaw), Math.sin(yaw) * side(berth)) * side(berth);
  if (!(input & 12) && Math.abs(correction) < 0.32 && Math.abs(p.z) < 3) {
    yaw += Math.max(-0.035, Math.min(0.035, correction));
  }
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw);
  const x = p.x + dx * speed * 0.05,
    z = p.z + dz * speed * 0.05;
  // A capsule along the keel must stay in the fairway or assigned slip.
  for (let i = -4; i <= 4; i++) {
    const a = (x + i * dx) * side(berth),
      c = z + i * dz;
    if (
      Math.abs(c) > 40 ||
      a < -8.5 ||
      a > 22.5 ||
      (a > 8.5 && Math.abs(c) > 3)
    ) {
      p.speed = 0;
      p.hit = true;
      return;
    }
  }
  Object.assign(p, { speed, yaw, x, z, hit: false });
}
export function ready(p, n) {
  return (
    Math.abs(p.x - 17 * side(n)) < 2.25 &&
    Math.abs(p.z) <= 2 &&
    Math.sin(p.yaw) * side(n) > 0.96 &&
    Math.abs(p.speed) <= 0.5
  );
}
export function verify(berth, inputs) {
  if (!Array.isArray(inputs) || inputs.length > 12000) return false;
  const p = spawn();
  for (const mask of inputs) {
    if (!Number.isInteger(mask) || mask < 0 || mask > 31) return false;
    tick(p, mask, berth);
  }
  return ready(p, berth);
}
