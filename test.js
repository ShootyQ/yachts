import test from "node:test";
import assert from "node:assert/strict";
import { route, ports, position, catalog, summer, nm } from "./game.js";
test("real nautical time and restart", () => {
  const boat = { to: "Monaco", speed: 15 };
  Object.assign(boat, route(boat, "Miami", 0));
  assert.equal(position(boat, 86400000).miles, 360);
  const restored = JSON.parse(JSON.stringify(boat));
  assert.deepEqual(position(boat, 86400000), position(restored, 86400000));
  assert.deepEqual(position(boat, boat.end).point, ports.Miami);
  const trip = route(restored, "Dubai", 86400000);
  assert.ok(nm(trip.path[0], position(boat, 86400000).point) < 0.001);
});
test("connected ports and redirects", () => {
  for (const to in ports)
    for (const dest in ports)
      if (dest !== to) {
        const b = { to, speed: 12 },
          trip = route(b, dest, 0);
        assert.ok(trip.distance > 0);
        Object.assign(b, trip);
        for (const f of [0.1, 0.5, 0.9])
          assert.ok(route(b, to, b.end * f).distance > 0);
      }
});
test("collection", () => {
  assert.equal(catalog.length, 26);
  assert.equal(summer(Date.parse("2027-06-01")), true);
  assert.equal(summer(Date.parse("2027-09-01")), false);
});

import { engine } from "./engine.js";
test("solo fleet survives a browser storage round trip", async () => {
  const w = { users: {}, shows: {}, orders: {}, issued: {} };
  const { act } = engine(w);
  await act("captain", { action: "join", to: "Monaco" });
  const uid = w.users.captain.fleet[0].uid;
  await act("captain", { action: "sail", uid, to: "Miami" });
  const state = await engine(JSON.parse(JSON.stringify(w))).act("captain", {
    action: "state",
  });
  assert.equal(state.users[0].fleet[0].to, "Miami");
  assert.ok(state.users[0].fleet[0].end > state.t);
});

import { readVoyage, traffic } from "./traffic.js";
test("shared tracks carry only validated display data", () => {
  const now = Date.now();
  for (const boat of traffic(now)) {
    const shared = readVoyage(
      "#voyage=" + encodeURIComponent(JSON.stringify({ ...boat, mine: true })),
    );
    assert.ok(shared.shared && !shared.mine);
    assert.deepEqual(position(shared, now).point, position(boat, now).point);
  }
  for (const bad of [
    "#voyage=%",
    "",
    '#voyage={"to":"__proto__","id":0,"name":"x"}',
  ])
    assert.equal(readVoyage(bad), undefined);
});
