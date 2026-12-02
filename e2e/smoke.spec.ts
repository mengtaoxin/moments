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

  test("whisper date toggles between smart time and the full timestamp", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => {
      pageErrors.push(error.message);
    });
    page.on("console", (message) => {
      if (message.type() === "error") {
        pageErrors.push(message.text());
      }
    });

    await page.goto("/pages/whispers/");
    await expect(page.locator("html")).toHaveAttribute("data-has-hydrated", "true");

    const cards = page.locator("article").filter({ has: page.locator("time") });
    await expect(cards.first()).toBeVisible();
    const counts = await cards.evaluateAll((nodes) =>
      nodes.map((node) => ({
        times: node.querySelectorAll("time").length,
        buttons: node.querySelectorAll("button").length,
      })),
    );
    expect(counts.length).toBeGreaterThan(0);
    for (const item of counts) {
      expect(item.times).toBe(1);
      expect(item.buttons).toBe(1);
    }

    const toggle = cards.first().getByRole("button");
    const time = toggle.locator("time");
    const resting =
      /^(?:just now|\d+ hour ago|\d+ hours ago|\d+ day ago|\d+ days ago|\d{4}-\d{2}-\d{2})$/;

    await expect(time).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(time).toHaveText(resting);

    const beforeHover = (await time.innerText()).trim();
    await toggle.hover();
    await expect(time).toHaveText(beforeHover);

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(time).toHaveText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const full = (await time.innerText()).trim();
    await expect(time).toHaveAttribute("datetime", full.replace(" ", "T"));

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(time).toHaveText(resting);
    await expect(time).not.toHaveText(/\d{2}:\d{2}:\d{2}/);
    expect(pageErrors).toEqual([]);
  });

  test("tv anime list loads", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "番剧" }).click();
    await expect(page).toHaveURL(/\/pages\/tv-anime\/?$/);
    await expect(page).toHaveTitle(/番剧/);

    const link = page.getByRole("link", { name: "Your Lie in April" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://www.imdb.com/title/tt3895150/");
    await expect(link).toHaveAttribute("target", "_blank");

    const image = link.locator("img");
    await expect(image).toBeVisible();
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("tv series list loads", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "连续剧" }).click();
    await expect(page).toHaveURL(/\/pages\/tv-series\/?$/);
    await expect(page).toHaveTitle(/连续剧/);

    const series = [
      { name: "Two and a Half Men", href: "https://www.imdb.com/title/tt0369179/" },
      { name: "Legal High", href: "https://www.imdb.com/title/tt2276587/" },
      { name: "Friends", href: "https://www.imdb.com/title/tt0108778/" },
    ] as const;

    for (const show of series) {
      const link = page.getByRole("link", { name: show.name });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", show.href);
      await expect(link).toHaveAttribute("target", "_blank");
    }

    const image = page.getByRole("link", { name: "Friends" }).locator("img");
    await expect(image).toBeVisible();
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("image gallery loads", async ({ page }) => {
    await page.goto("/pages/image-gallery/");
    await expect(page).toHaveTitle(/Gallery|Moments|Image/i);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  });
});
