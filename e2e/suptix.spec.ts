import { expect, test } from "@playwright/test";

test.describe("SUPTIX — Seguridad, Autenticación y UI End-to-End", () => {
  test("protege rutas privadas redirigiendo a /login sin sesión", async ({
    page,
  }) => {
    for (const protectedRoute of [
      "/dashboard",
      "/tickets",
      "/tickets/nuevo",
      "/admin",
      "/seguridad",
    ]) {
      await page.goto(protectedRoute);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("expone /api/health con la versión y bloquea rutas privadas en /robots.txt", async ({
    request,
  }) => {
    const health = await request.get("/api/health");
    expect(health.status()).toBe(200);
    const body = await health.json();
    expect(body.status).toBe("ok");
    expect(body.app).toBe("SUPTIX");
    expect(body.version).toBe("1.0.0");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const robotsText = await robots.text();
    expect(robotsText).toContain("Disallow: /dashboard");
    expect(robotsText).toContain("Disallow: /admin");

    const manifest = await request.get("/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    const manifestJson = await manifest.json();
    expect(manifestJson.short_name).toBe("SUPTIX");
  });

  test("bloquea endpoints de exportación CSV (401) para usuarios no autenticados", async ({
    request,
  }) => {
    const ticketsCsv = await request.get("/api/export/tickets");
    expect(ticketsCsv.status()).toBe(401);

    const auditCsv = await request.get("/api/export/audit");
    expect(auditCsv.status()).toBe(401);
  });

  test("envía cabeceras de seguridad HTTP (CSP, X-Frame-Options, nosniff)", async ({
    request,
  }) => {
    const response = await request.get("/login");
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers["content-security-policy"]).toBeTruthy();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
  });

  test("renderiza login SUPTIX Glassmorphism, pestaña de registro y barra de seguridad de contraseña", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(page.getByText("SUPTIX").first()).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "Iniciar sesión" })
    ).toBeVisible();

    // Switch to client registration tab and verify live password strength meter
    await page.getByRole("tab", { name: "Crear cuenta cliente" }).click();

    const progress = page.getByRole("progressbar", {
      name: "Nivel de seguridad de la contraseña",
    });
    await expect(progress).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "0");

    const passInput = page.getByPlaceholder("Crea una contraseña segura");
    await passInput.fill("ClaveSegura#2026");
    await expect(progress).toHaveAttribute("aria-valuenow", "5");
    await expect(page.getByText("Seguridad: Segura")).toBeVisible();
  });

  test("permite navegar al flujo de recuperación de contraseña en vista móvil", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");

    await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
    await expect(page).toHaveURL(/\/recuperar-clave/);
    await expect(
      page.getByRole("heading", { name: /recuperar|restablecer/i })
    ).toBeVisible();
  });
});
