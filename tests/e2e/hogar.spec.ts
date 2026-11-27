import { expect, test } from "@playwright/test";

test.describe("Hogar PWA — Validación Desktop y Móvil", () => {
  test("Flujo Solicitante, Comprador y Módulo P sin desbordes ni errores de consola", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Hogar" })).toBeVisible();

    const overflowLogin = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflowLogin).toBe(false);

    // 1. Entrar como Ayudante (Solicitante)
    await page.getByRole("button", { name: "Ayudante (María)" }).click();
    await expect(page.getByText("Has pedido 2 productos")).toBeVisible();

    // Tocar un producto para marcarlo como falta (1 toque)
    await page.getByRole("button", { name: /Yogur natural/i }).click();
    await expect(page.getByText("Has pedido 3 productos")).toBeVisible();

    const overflowSolicitante = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflowSolicitante).toBe(false);

    // 2. Cambiar a Comprador y probar recorrido
    await page.getByRole("button", { name: "Cerrar sesión" }).first().click();
    await page.getByRole("button", { name: "Comprador (Ana)" }).click();
    await page.getByRole("button", { name: "Macro" }).click();
    await page.getByRole("button", { name: "Comprado" }).first().click();

    const overflowComprador = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflowComprador).toBe(false);

    // 3. Entrar a Módulo P (Super Admin)
    await page.getByRole("button", { name: "Cerrar sesión" }).first().click();
    await page.getByRole("button", { name: "Módulo P: Super Admin" }).click();
    await expect(page.getByText("Familia Pérez (casa-perez)")).toBeVisible();

    const overflowPlatform = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflowPlatform).toBe(false);

    expect(consoleErrors).toEqual([]);
  });
});
