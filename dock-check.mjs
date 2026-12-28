import { chromium } from "playwright-core";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("console", (m) => {
    if (m.type() === "log") console.log(m.text());
  });
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(process.argv[2] || "http://localhost:4191/yachts/");
  const click = (s) =>
    page.getByText(s, { exact: true }).first().click({ timeout: 60000 });
  await click("Launch yacht");
  await click("Pilot into berth");
  await page.waitForSelector(".waterway canvas");
  await page.waitForTimeout(900);
  await page.screenshot({ path: "/tmp/berth.jpg" });
  await page.evaluate(async () => {
    const press = (code, down) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", { code }),
      );
    async function hold(code, until) {
      press(code, true);
      const deadline = performance.now() + 90000;
      while (!until()) {
        if (performance.now() > deadline)
          throw Error(document.querySelector(".instruments").innerText);
        await new Promise((r) => setTimeout(r, 16));
      }
      press(code, false);
      console.log(document.querySelector(".instruments").innerText);
    }
    await hold("ArrowUp", () =>
      document
        .querySelector(".instruments span")
        .textContent.startsWith("Turn"),
    );
    await hold(
      "Space",
      () =>
        document.querySelector(".instruments strong").textContent === "0.0 kn",
    );
    await hold(
      "ArrowRight",
      () =>
        Number(
          document
            .querySelector(".instruments div")
            .innerText.split("·")[2]
            .split("°")[0],
        ) >= 82,
    );
    await hold(
      "ArrowUp",
      () =>
        Number(
          document
            .querySelector(".instruments div")
            .innerText.split("·")[1]
            .split("m")[0],
        ) < 2.1,
    );
    press("Space", true);
  });
  await click("Moor yacht");
  await page.getByText("Practice docking").waitFor();
  await page.reload();
  await page.getByText("Practice docking").waitFor();
  console.log("Docked and persisted");
} finally {
  await browser.close();
}
