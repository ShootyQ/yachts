import { catalog, position, ports, route, nm } from "./game.js";

const lanes = [
  ["Miami", "Lisbon"],
  ["Monaco", "Dubai"],
  ["Sydney", "Tahiti"],
  ["Lagos", "Durban"],
  ["Singapore", "Maldives"],
  ["Kingston", "Miami"],
  ["Dubai", "Mumbai"],
  ["Sydney", "Durban"],
  ["Lisbon", "Maldives"],
  ["Miami", "Tahiti"],
  ["Singapore", "Sydney"],
  ["Barcelona", "Genoa"],
].map(([from, to], i) => {
  const d = catalog[i + 3];
  const boat = {
    ...d,
    owner: "Simulated captain",
    demo: true,
    uid: "demo" + i,
    to: from,
  };
  const forward = route(boat, to, 0);
  const back = route({ ...boat, to }, from, 0);
  return (t) => {
    const elapsed = (t + i * 99233456) % (forward.end + back.end);
    const trip = elapsed < forward.end ? forward : back;
    const start = Math.floor(t - elapsed + (trip === back ? forward.end : 0));
    return { ...boat, ...trip, start, end: start + trip.end };
  };
});
export const traffic = (t) => lanes.map((fn) => fn(t));

export function linkFor({ name, id, to, start, path }) {
  const url = new URL(location.href);
  url.hash =
    "voyage=" +
    encodeURIComponent(JSON.stringify({ name, id, to, start, path }));
  return url.href;
}

export function readVoyage(hash) {
  if (!hash.startsWith("#voyage=") || hash.length > 16000) return;
  try {
    const { name, id, to, start, path } = JSON.parse(
      decodeURIComponent(hash.slice(8)),
    );
    if (
      typeof name !== "string" ||
      name.length > 24 ||
      !Number.isInteger(id) ||
      !catalog[id] ||
      typeof to !== "string" ||
      !Object.hasOwn(ports, to)
    )
      return;
    const boat = {
      name,
      id,
      to,
      speed: catalog[id].speed,
      owner: "Shared voyage",
      uid: "shared",
      shared: true,
    };
    if (!path) return boat;
    if (
      !Array.isArray(path) ||
      path.length < 2 ||
      path.length > 256 ||
      !Number.isSafeInteger(start) ||
      start < 0 ||
      start > Date.now() + 86400000
    )
      return;
    if (
      !path.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every(
            (v, i) => Number.isFinite(v) && Math.abs(v) <= (i ? 90 : 180),
          ),
      )
    )
      return;
    if (String(path.at(-1)) !== String(ports[to])) return;
    const distance = path.slice(1).reduce((n, p, i) => n + nm(path[i], p), 0);
    return {
      ...boat,
      start,
      path,
      distance,
      end: start + (distance / boat.speed) * 3600000,
    };
  } catch {
    return;
  }
}
