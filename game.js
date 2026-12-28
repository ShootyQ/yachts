import { geoDistance, geoInterpolate } from "d3-geo";
export const ports = {
  Monaco: [7.45, 43.72],
  "Saint-Tropez": [6.69, 43.27],
  Miami: [-80.12, 25.76],
  Bahamas: [-77.34, 25.1],
  Dubai: [55.11, 25.14],
  Maldives: [73.55, 4.17],
  Singapore: [103.86, 1.23],
  Sydney: [151.29, -33.84],
  Tahiti: [-149.65, -17.52],
  Barcelona: [2.23, 41.34],
  Lisbon: [-9.32, 38.62],
  Genoa: [8.92, 44.37],
  Tangier: [-5.79, 35.84],
  Tunis: [10.38, 36.84],
  Valletta: [14.54, 35.9],
  Alexandria: [29.87, 31.24],
  Limassol: [33.05, 34.63],
  Muscat: [58.59, 23.65],
  Colombo: [79.81, 6.94],
  Mumbai: [72.8, 18.89],
  Phuket: [98.29, 7.76],
  Penang: [100.37, 5.43],
  Mombasa: [39.73, -4.08],
  Durban: [31.08, -29.88],
  Lagos: [3.4, 6.37],
  Kingston: [-76.83, 17.92],
};
const graph = new Map();
function lane(...points) {
  points = points.map((x) => ports[x] || x);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    for (const [u, v] of [
      [a, b],
      [b, a],
    ]) {
      if (!graph.has(String(u))) graph.set(String(u), []);
      graph.get(String(u)).push(v);
    }
  }
}
const med = [4, 39],
  atl = [-72, 27],
  ind = [65, 5],
  south = [21, -36],
  pac = [-160, -30];
lane("Monaco", [7.5, 43.57], [7.09, 43.4], [6.79, 43.27], "Saint-Tropez");
lane(
  "Saint-Tropez",
  [6.79, 43.21],
  [6.3, 42.8],
  [4.85, 41],
  [4.65, 39.7],
  med,
  [1, 38.3],
  [0.4, 37.5],
  [-2, 36],
  [-5.6, 35.96],
  [-10, 35],
  [-32, 30],
  atl,
  [-76, 26.7],
  [-77, 25.65],
  "Bahamas",
);
lane("Miami", [-79.5, 25.7], [-79.3, 26], [-78, 25.7], "Bahamas");
lane(
  med,
  [8, 38.5],
  [11.5, 37.5],
  [12, 36.5],
  [16, 34],
  [32.5, 31.77],
  [32.35, 31.4],
  [32.31, 30.6],
  [32.58, 29.87],
  [32.74, 29.33],
  [33.28, 28.3],
  [33.7, 27.83],
  [34, 27.6],
  [38, 21],
  [40.5, 17],
  [43.4, 12.55],
  [45, 12],
  [53, 13.6],
  [56, 13.4],
  ind,
  [72, 3.8],
  [73.6, 3.9],
  "Maldives",
);
lane(
  ind,
  [62, 19],
  [60, 24],
  [57, 25.9],
  [56.5, 26.65],
  [55.6, 26.3],
  [55, 25.3],
  "Dubai",
);
lane(
  "Maldives",
  [80, 4],
  [94, 6.5],
  [96, 6.15],
  [98, 5.7],
  [101, 2.5],
  [103.5, 1.16],
  "Singapore",
);
lane(
  [94, 6.5],
  [92, 0],
  [103, -10],
  [110, -24],
  [115, -36],
  [139, -39],
  [144, -39.5],
  [150, -39],
  [152, -37],
  "Sydney",
);
lane(
  ind,
  [54, -8],
  [48, -11],
  [42, -18],
  [34, -31],
  south,
  [12, -37],
  [0, -20],
  [-24, 0],
  [-29, 20],
  [-32, 30],
);
lane(
  "Sydney",
  [168, -32],
  pac,
  [-100, -45],
  [-77, -57],
  [-66, -58],
  [-42, -40],
  [-26, -12],
  [-24, 0],
);
lane(
  pac,
  "Tahiti",
  [-105, 4],
  [-79.5, 6],
  [-79.55, 8.94],
  [-79.91, 9.36],
  [-79.9, 9.6],
  [-78, 16],
  [-75, 18.5],
  [-74.43, 19.7],
  [-73.52, 20.4],
  [-73, 21],
  [-71.7, 23],
  atl,
);
lane(med, [4.6, 40.2], "Barcelona");
lane([-10, 35], [-9.7, 38.57], "Lisbon");
lane("Monaco", [8.4, 43.8], "Genoa");
lane([-5.6, 35.96], [-5.79, 35.92], "Tangier");
lane([11.5, 37.5], [10.66, 37.24], "Tunis");
lane([16, 34], [14.8, 35.75], "Valletta");
lane([32.35, 31.4], [32.5, 31.77], [30, 31.8], "Alexandria");
lane([32.35, 31.4], "Limassol");
lane([60, 24], [59.7, 24], "Muscat");
lane("Maldives", "Colombo");
lane(ind, [69, 18], [72.6, 18.7], "Mumbai");
lane([98, 5.7], "Phuket");
lane([98, 5.7], [99.9, 4.8], [100.38, 5.2], "Penang");
lane([54, -8], "Mombasa");
lane([34, -31], "Durban");
lane([-24, 0], [2, 0], "Lagos");
lane([-78, 16], "Kingston");
export const nm = (a, b) => geoDistance(a, b) * 3440.065;
export function route(boat, to, now) {
  const s = position(boat, now),
    queue = s.arrived
      ? [[0, [s.point]]]
      : [boat.path[s.i], boat.path[s.i + 1]].map((p) => [
          nm(s.point, p),
          [s.point, p],
        ]);
  const seen = new Set();
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [distance, path] = queue.shift(),
      p = path.at(-1);
    if (String(p) === String(ports[to]))
      return {
        distance,
        path,
        to,
        start: now,
        end: now + (distance / boat.speed) * 3600000,
      };
    if (seen.has(String(p))) continue;
    seen.add(String(p));
    for (const q of graph.get(String(p)) || []) {
      queue.push([distance + nm(p, q), [...path, q]]);
    }
  }
  throw Error("No route");
}
export function position(b, t) {
  if (!b.end || t >= b.end)
    return { point: ports[b.to], arrived: true, miles: b.distance || 0 };
  const miles = (Math.max(0, t - b.start) * b.speed) / 3600000;
  let left = miles;
  for (let i = 0; i < b.path.length - 1; i++) {
    const a = b.path[i],
      c = b.path[i + 1],
      d = nm(a, c);
    if (left < d || i === b.path.length - 2)
      return { point: geoInterpolate(a, c)(left / (d || 1)), i, miles };
    left -= d;
  }
}
export const catalog =
  "Solstice|Mistral|Ripple|Cobalt|Azzurra|Windward|Aria|Zephyr|Indigo|Luna|Serenity|Azure|Marina|Eclipse|Meridian|Odyssey|Orion|Imperial|Aurora|Riviera|Atlantic Explorer|Centurion|Grand Prix|Navigator|World Traveller|Founder"
    .split("|")
    .map((name, id) => {
      const k = [
        0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 5, 4, 6, 5, 2,
        4, 5,
      ][id];
      return {
        name,
        id,
        type: [
          "Cruiser",
          "Sport",
          "Sailing",
          "Catamaran",
          "Luxury",
          "Superyacht",
          "Megayacht",
        ][k],
        speed: [12, 30, 8, 10, 18, 15, 13][k],
        length: [
          18, 11, 13, 15, 17, 19, 22, 25, 18, 23, 26, 29, 32, 34, 42, 48, 54,
          75, 90, 58, 35, 80, 59, 27,
        ][id],
        price: id >= 20 ? 0 : [0, 399, 599, 799, 1299, 2499, 4999][k],
        cap: { 14: 1000, 15: 250, 16: 50, 17: 10, 18: 1, 19: 50 }[id],
        season: id === 19,
        reward: [
          "Cross the Atlantic",
          "Sail 100,000 nm",
          "Win a boat show",
          "Circle the globe",
          "Visit 25 countries",
          "Enter the inaugural show",
        ][id - 20],
      };
    });
export const summer = (t) => [5, 6, 7].includes(new Date(t).getUTCMonth());
