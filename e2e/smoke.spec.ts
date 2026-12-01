import { expect, test } from "@playwright/test";

test.describe("site smoke", () => {
  test("home shows Moments brand and main nav", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Moments/);
    await expect(page.getByRole("link", { name: "Moments", exact: true })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pages" }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Blogs" }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Whispers" }),
    ).toBeVisible();
    await expect(page.getByText("Moments by mengtao.")).toBeVisible();
  });

  test("pages index loads", async ({ page }) => {
    await page.goto("/pages/");
    await expect(page).toHaveTitle(/Moments/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("blog index loads", async ({ page }) => {
    await page.goto("/blog/");
    await expect(page).toHaveTitle(/Blog|Moments/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("whispers list loads", async ({ page }) => {
    await page.goto("/pages/whispers/");
    await expect(page).toHaveTitle(/Whisper|Moments/);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });

  test("image gallery loads", async ({ page }) => {
    await page.goto("/pages/image-gallery/");
    await expect(page).toHaveTitle(/Gallery|Moments|Image/i);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });
});
