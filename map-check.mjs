import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const base = process.argv[2] || "http://localhost:4173/yachts/";
try {
  const ctx = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(base);
  const click = (s) => p.getByText(s, { exact: true }).first().click();
  await click("Launch yacht");
  await click("World map");
  await p.waitForSelector(".buoy.mine");
  await p.screenshot({ path: "/tmp/chart.jpg" });
  await p.locator(".chartbar button").first().click();
  await p.locator(".chartDetail .row").filter({ hasText: "MiamiPort" }).click();
  await click("Plan course");
  await click("Sail to Miami");
  await click("World map");
  await p.getByTitle("Find my yacht").click();
  await click("Share voyage");
  const url = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(url.includes("#voyage="));
  const friend = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  friend.on("pageerror", (e) => console.error(e.message));
  await friend.goto(url);
  await friend.locator("select").selectOption("Miami");
  await friend.getByText("Launch yacht").click();
  await friend.getByText(/Shared itinerary/).waitFor();
  await friend.screenshot({ path: "/tmp/shared.jpg" });
  console.log("Map, route and second-browser tracking passed");
} finally {
  await browser.close();
}
