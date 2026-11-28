import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const pages = ["/es", "/es/apartments", "/es/neighborhoods", "/es/owners", "/es/sign-in", "/es/faq", "/es/careers"];

/** On a phone nothing may stick out sideways (the page must not pan left/right). */
for (const path of pages) {
  test(`no sideways scroll on phones: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
    expect(scroll).toBeLessThanOrEqual(width);
  });
}

test("no sideways scroll on phones: a home page", async ({ page }) => {
  await page.goto("/es/apartments");
  await page.goto((await page.locator('a[href^="/es/apartments/"]').first().getAttribute("href"))!);
  await page.waitForLoadState("networkidle");
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll).toBeLessThanOrEqual(width);
  // The price bar with the main action is always at hand
  await expect(page.getByRole("button", { name: /Agendar visita por video/ }).last()).toBeInViewport();
});

/** Staff panel on a phone (demo admin): bottom tab bar, "More" sheet, collapsed cards, WCAG AA. */
test("panel on phones: tab bar, more sheet and short cards", async ({ page }) => {
  await page.goto("/es/sign-in");
  await page.locator('form[action="/api/auth/demo"]:has(input[value="admin"]) button').click();
  await page.waitForURL(/\/es\/panel$/);
  await page.waitForLoadState("networkidle");

  const tabs = page.getByRole("navigation", { name: "Panel" });
  await expect(tabs.getByRole("link", { name: "Bandeja" })).toHaveAttribute("aria-current", "page");
  // Still reachable after scrolling to the bottom
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(tabs.getByRole("link", { name: "Agenda" })).toBeInViewport();

  // Cards are short: details stay hidden until asked for
  const toggle = page.getByRole("button", { name: "Ver detalles" }).first();
  await toggle.scrollIntoViewIfNeeded();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(page.getByRole("button", { name: "Ocultar detalles" }).first()).toHaveAttribute("aria-expanded", "true");

  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll).toBeLessThanOrEqual(width);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} → ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);

  // "More" opens the other sections; the button then names the current one
  await tabs.getByRole("button", { name: "Más" }).click();
  await page.getByRole("link", { name: "Métricas" }).click();
  await page.waitForURL(/\/panel\/metrics$/);
  await expect(page.getByRole("navigation", { name: "Panel" }).getByRole("button", { name: "Métricas" })).toBeVisible();
});
