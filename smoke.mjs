import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 650 } });
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await page.goto("http://localhost:3101");
  await page.getByText("Launch yacht").waitFor();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: "/tmp/start.jpg" });
  const click = (text) =>
    page.getByText(text, { exact: true }).first().click({ timeout: 30000 });
  await click("Launch yacht");
  await click("Set course");
  await click("Sail to Saint-Tropez");
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/tmp/sail.jpg" });
  await click("Shipyard");
  await page.getByText("Mistral").first().click();
  await page.getByText("Test order").first().click();
  await click("My fleet");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "/tmp/fleet.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  await click("My fleet");
  await page.waitForTimeout(1800);
  await page.screenshot({ path: "/tmp/mobile.jpg" });
  await click("World map");
  await click("Globe");
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "/tmp/globe.jpg" });
} finally {
  await browser.close();
}
