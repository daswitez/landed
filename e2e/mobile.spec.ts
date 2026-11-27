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
