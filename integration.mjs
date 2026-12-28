import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const player = () => {
  const token = randomUUID();
  return async (action, data = {}) => {
    const r = await fetch("http://localhost:3101/api", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, ...data }),
    });
    return r.ok ? await r.json() : r.status;
  };
};
assert.equal(
  (await (await fetch("http://localhost:3101/config")).json()).pay,
  false,
);
const a = player(),
  b = player();
await Promise.all([a("join", { to: "Miami" }), b("join", { to: "Monaco" })]);
const state = await a("state");
const { uid } = state.users.find((u) => u.publicId === state.me).fleet[0];
assert.equal(await b("sail", { uid, to: "Sydney" }), 400);
assert.equal(await a("buy", { id: 20, to: "Miami" }), 400);
await a("sail", { uid, to: "Sydney" });
assert.ok(
  (await b("state")).users.find((u) => u.publicId === state.me).fleet[0].end >
    Date.now(),
);
const results = await Promise.all(
  [a, b].map((fn) => fn("buy", { id: 18, to: "Miami" })),
);
assert.equal(results.filter((r) => r.serial === 1).length, 1);
assert.equal(results.filter((r) => r === 400).length, 1);
console.log(
  "Ownership, multiplayer, reward and concurrent one-of-one checks passed",
);
