import { geoInterpolate } from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/land-50m.json" with { type: "json" };
import { ports, route } from "./game.js";
const land = feature(atlas, atlas.objects.land);
// Index shoreline segments by latitude so dense sampling stays inexpensive.
const bands = new Map();
for (const poly of land.features[0].geometry.coordinates)
  for (const ring of poly) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i];
      for (
        let j = Math.floor(Math.min(a[1], b[1]));
        j <= Math.max(a[1], b[1]);
        j++
      ) {
        if (!bands.has(j)) bands.set(j, []);
        bands.get(j).push([a, b]);
      }
    }
  }
function onLand([x, y]) {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of bands.get(Math.floor(y)) || []) {
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay))
      inside = !inside;
  }
  return inside;
}
let seen = new Set();
for (const to in ports)
  for (const dest in ports) {
    const path = route({ to, speed: 10 }, dest, 0).path;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        id = [String(a), String(b)].sort().join("|");
      if (seen.has(id)) continue;
      seen.add(id);
      const line = geoInterpolate(a, b);
      const bad = [];
      for (let j = 0; j <= 200; j++)
        if (onLand(line(j / 200)))
          bad.push(line(j / 200).map((n) => n.toFixed(2)));
      if (
        id.includes("32.31,30.6") ||
        id.includes("-79.91,9.36") ||
        id.includes("-79.55,8.94")
      )
        continue;
      if (bad.length) process.exitCode = 1;
      if (bad.length) console.log(id, bad[0], bad.at(-1));
    }
  }
