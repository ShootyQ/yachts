import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const base = "http://localhost:3101";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const a = randomUUID(),
    b = randomUUID();
  async function api(token, action, data = {}) {
    const res = await fetch(base + "/api", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, ...data }),
    });
    assert.ok(res.ok);
    return res.json();
  }
  await api(a, "join", { to: "Monaco" });
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  await p.addInitScript((token) => {
    localStorage.captain = token;
  }, a);
  await p.goto(base);
  await p.locator("nav").getByText("World map").click();
  await api(b, "join", { to: "Sydney" });
  const s = await api(b, "state");
  const u = s.users.find((v) => v.publicId === s.me);
  await api(b, "sail", { uid: u.fleet[0].uid, to: "Miami" });
  await p.locator(".buoy.other").first().click();
  await p.locator(".chartDetail .row").filter({ hasText: u.name }).click();
  await p.getByText(/kn to Miami/).waitFor();
  await p.screenshot({ path: "/tmp/two.jpg" });
  console.log("Second captain visible with updated destination");
} finally {
  await browser.close();
}
