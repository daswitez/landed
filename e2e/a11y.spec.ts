import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/es", "/es/apartments", "/es/neighborhoods", "/es/owners", "/es/faq", "/es/sign-in", "/en/careers"];

/** WCAG 2.1 A/AA checks with axe on the public pages. Fails on serious or critical issues. */
for (const path of pages) {
  test(`accessibility: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}

test("accessibility: a home page", async ({ page }) => {
  await page.goto("/es/apartments");
  await page.goto((await page.locator('a[href^="/es/apartments/"]').first().getAttribute("href"))!);
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
});
