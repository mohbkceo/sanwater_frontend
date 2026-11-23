import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import process from "node:process";
const modulePath = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(
  modulePath ? pathToFileURL(modulePath).href : "playwright"
);
const browser = await chromium.launch({ headless: true, channel: "chromium" });
const output = path.resolve("docs/catalog-qa");
await mkdir(output, { recursive: true });
const results = [];
try {
  for (const language of ["en", "fr", "ar"])
    for (const [device, width] of [
      ["desktop", 1440],
      ["tablet", 768],
      ["mobile", 390],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height: 960 },
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      // Guarantee the QA fixture cannot make a request to production.
      await page.route("**/*", (route) =>
        new URL(route.request().url()).hostname === "127.0.0.1"
          ? route.continue()
          : route.abort(),
      );
      await page.goto(
        `http://127.0.0.1:5179/ui-tests/browser/catalog.html?lang=${language}`,
      );
      await page.locator("h1").waitFor();
      await page.locator("#variants > summary").click();
      await page.locator("[role=table]").waitFor();
      const overflow = await page.evaluate(() => ({
        document: document.documentElement.scrollWidth > innerWidth,
        editor:
          document.querySelector("form").scrollWidth >
          document.querySelector("form").clientWidth + 1,
      }));
      assert.equal(
        overflow.document,
        false,
        `${language} ${device}: document overflow`,
      );
      assert.equal(
        overflow.editor,
        false,
        `${language} ${device}: editor overflow`,
      );
      assert.equal(
        await page.locator("html").getAttribute("dir"),
        language === "ar" ? "rtl" : "ltr",
      );
      const unresolved = await page.locator("body").innerText();
      assert.equal(
        /catalog\.[A-Za-z]+/.test(unresolved),
        false,
        "Missing catalog translation",
      );
      await page.locator("#admin-content").evaluate((element) => {
        element.scrollTop = 0;
      });
      await page.screenshot({
        path: path.join(output, `${language}-${device}.png`),
        fullPage: true,
      });
      const price = page.locator("[role=row] input[type=number]").first();
      await price.fill("0");
      await page.keyboard.press("Tab");
      const focusVisible = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement);
        return (
          style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2
        );
      });
      assert.equal(
        focusVisible,
        true,
        `${language} ${device}: missing keyboard focus`,
      );
      await page.locator("[role=table]").evaluate((element) => {
        document.querySelector("#admin-content").scrollTop =
          element.offsetTop - 240;
      });
      await page.screenshot({
        path: path.join(output, `${language}-${device}-variants.png`),
        fullPage: true,
      });
      assert.deepEqual(errors, [], `${language} ${device}: runtime errors`);
      results.push({
        language,
        device,
        width,
        overflow,
        keyboardFocus: true,
        runtimeErrors: errors,
      });
      await context.close();
    }
  for (const screen of ["list", "families", "shipping", "analytics"]) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 960 },
      reducedMotion: "reduce",
    });
    await page.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1"
        ? route.continue()
        : route.abort(),
    );
    await page.goto(
      `http://127.0.0.1:5179/ui-tests/browser/catalog.html?screen=${screen}`,
    );
    await page.locator("h1").waitFor();
    if (screen === "shipping")
      await page.locator("input[type=search]").nth(1).waitFor();
    if (screen === "analytics")
      await page
        .getByRole("link", { name: "Thermostatic shower column" })
        .first()
        .waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    assert.equal(overflow, false, `${screen} overflow`);
    await page.screenshot({
      path: path.join(output, `${screen}-mobile.png`),
      fullPage: true,
    });
    results.push({ screen, width: 390, overflow });
    await page.close();
  }
  await writeFile(
    path.join(output, "results.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(
    `Passed ${results.length} browser layout checks; screenshots in ${output}`,
  );
} finally {
  await browser.close();
}
