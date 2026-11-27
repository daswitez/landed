import { expect, test } from "@playwright/test";

/** The API refuses what it should, without needing an account. */
test.describe("API guards", () => {
  test("staff endpoints need a session", async ({ request }) => {
    for (const path of ["/api/admin/users", "/api/leads", "/api/visits"]) {
      const res = await request.get(path);
      expect([401, 405], path).toContain(res.status());
    }
  });

  test("writes from another site are refused (CSRF)", async ({ request }) => {
    const res = await request.post("/api/leads", {
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      data: { intent: "ask" },
    });
    expect(res.status()).toBe(403);
  });

  test("the assistant validates its input before calling the model", async ({ request, baseURL }) => {
    const res = await request.post("/api/assistant", {
      headers: { origin: baseURL!, "content-type": "application/json" },
      data: { lang: "es", messages: [] },
    });
    expect(res.status()).toBe(400);
  });

  test("a demo login with an unknown role goes back to sign-in", async ({ request, baseURL }) => {
    const res = await request.post("/api/auth/demo", {
      headers: { origin: baseURL! },
      form: { role: "superuser", lang: "es" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toMatch(/\/es\/sign-in\?error=/);
  });
});
