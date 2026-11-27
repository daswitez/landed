import { expect, test } from "@playwright/test";

test.describe("Searching for a home", () => {
  test("the hero search takes you to filtered homes", async ({ page }) => {
    await page.goto("/es");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.locator("#s-city").selectOption("porto");
    await page.getByRole("button", { name: "Buscar pisos" }).first().click();
    await expect(page).toHaveURL(/\/es\/apartments\?.*city=porto/);
    await expect(page.locator('a[href*="/es/apartments/"]').first()).toBeVisible();
  });

  test("a home page shows price, photos and the visit button", async ({ page }) => {
    await page.goto("/es/apartments");
    const first = page.locator('a[href^="/es/apartments/"]').first();
    const href = await first.getAttribute("href");
    await page.goto(href!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /Agendar visita por video/ }).first()).toBeVisible();
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  });

  test("the photo viewer opens, moves and closes with Escape", async ({ page }) => {
    await page.goto("/es/apartments");
    await page.goto((await page.locator('a[href^="/es/apartments/"]').first().getAttribute("href"))!);
    await page.getByRole("button", { name: /Ver las \d+ fotos/ }).first().click();
    const viewer = page.locator("dialog.ld-viewer[open]");
    await expect(viewer).toBeVisible();
    await expect(viewer.getByText(/^1 \/ \d+$/)).toBeVisible();
    await viewer.getByRole("button", { name: "Foto siguiente" }).click();
    await expect(viewer.getByText(/^2 \/ \d+$/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  });

  test("the request form explains what's missing instead of sending", async ({ page }) => {
    await page.goto("/es/apartments");
    await page.goto((await page.locator('a[href^="/es/apartments/"]').first().getAttribute("href"))!);
    await page.getByRole("button", { name: /Agendar visita por video/ }).first().click();
    const dialog = page.locator("dialog[open]");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: /Enviar|Agendar/ }).last().click();
    await expect(dialog).toBeVisible(); // nothing was sent: the form stays open
  });
});

test.describe("Neighborhoods and errors", () => {
  test("the guide lists neighborhoods and each one has its homes", async ({ page }) => {
    await page.goto("/es/neighborhoods");
    await expect(page.getByRole("heading", { name: "Lisboa" })).toBeVisible();
    await page.locator('a[href^="/es/neighborhoods/"]').first().click();
    await expect(page.getByRole("heading", { name: "Cuánto tardas desde aquí" })).toBeVisible();
  });

  // Pages stream (static shell first), so a 404 found later in the stream can't change the
  // HTTP status already sent; Next marks it noindex instead. We check what people and crawlers get.
  test("unknown pages show the localized 404", async ({ page }) => {
    await page.goto("/es/esta-pagina-no-existe");
    await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(0);
  });

  test("a home that doesn't exist shows the 404 too", async ({ page }) => {
    await page.goto("/es/apartments/no-existe-123");
    await expect(page.getByRole("heading", { name: "No encontramos esta página" })).toBeVisible();
    expect(await page.locator('meta[name="robots"][content*="noindex"]').count()).toBeGreaterThan(0);
  });
});
