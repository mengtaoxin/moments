import { expect, test, type Page } from "@playwright/test";

/** Card section: heading → title row → card. */
function coverLinkCard(page: Page, title: string) {
  return page.getByRole("heading", { name: title, exact: true }).locator("xpath=../..");
}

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

  test("games list opens Steam from the mark beside the title", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "Games" }).click();
    await expect(page).toHaveURL(/\/pages\/games\/?$/);
    await expect(page).toHaveTitle(/Games/);

    const card = coverLinkCard(page, "Raging Loop");
    const link = card.getByRole("link", { name: "Open in Steam" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      "href",
      "https://store.steampowered.com/app/648100/Raging_Loop/",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link.locator("svg")).toBeVisible();
    await expect(page.getByRole("link", { name: "Raging Loop" })).toHaveCount(0);

    const image = card.locator("img");
    await expect(image).toBeVisible();
    expect(await image.evaluate((node) => node.closest("a") !== null)).toBe(false);
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("tv anime list opens IMDb from the mark beside the title", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "Anime" }).click();
    await expect(page).toHaveURL(/\/pages\/tv-anime\/?$/);
    await expect(page).toHaveTitle(/Anime/);

    const card = coverLinkCard(page, "Your Lie in April");
    const link = card.getByRole("link", { name: "Open in IMDb" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://www.imdb.com/title/tt3895150/");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link.locator("svg")).toBeVisible();
    await expect(page.getByRole("link", { name: "Your Lie in April" })).toHaveCount(0);

    const image = card.locator("img");
    await expect(image).toBeVisible();
    expect(await image.evaluate((node) => node.closest("a") !== null)).toBe(false);
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("tv series list opens IMDb from the mark beside the title", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "TV Series" }).click();
    await expect(page).toHaveURL(/\/pages\/tv-series\/?$/);
    await expect(page).toHaveTitle(/TV Series/);

    const series = [
      { name: "Two and a Half Men", href: "https://www.imdb.com/title/tt0369179/" },
      { name: "Legal High", href: "https://www.imdb.com/title/tt2276587/" },
      { name: "Friends", href: "https://www.imdb.com/title/tt0108778/" },
    ] as const;

    for (const show of series) {
      const card = coverLinkCard(page, show.name);
      const link = card.getByRole("link", { name: "Open in IMDb" });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", show.href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link.locator("svg")).toBeVisible();
      expect(await card.locator("img").evaluate((node) => node.closest("a") !== null)).toBe(false);
    }

    const image = coverLinkCard(page, "Friends").locator("img");
    await expect(image).toBeVisible();
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("sample whisper links to the anime it is about", async ({ page }) => {
    await page.goto("/pages/whispers/");
    const card = page.locator("article").filter({ hasText: "今天又看了一遍四月是你的谎言" });
    const link = card.getByRole("link", { name: "Your Lie in April" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/pages/tv-anime#your-lie-in-april");

    await page.goto("/pages/tv-anime/");
    await expect(page.locator("#your-lie-in-april")).toHaveCount(1);
  });

  test("image gallery loads", async ({ page }) => {
    await page.goto("/pages/image-gallery/");
    await expect(page).toHaveTitle(/Gallery/);
    await expect(page.getByRole("heading", { name: "Gallery", exact: true })).toBeVisible();
    await expect(page.getByText("Look quietly. Click any image to enlarge.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Portrait · Dusk" })).toBeVisible();
    await expect(page.getByText("A portrait of a girl in golden dusk light.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Portrait · Flowers and Smiles" }),
    ).toBeVisible();
    await expect(
      page.getByText("A colorful portrait, the figure ringed by flowers and smiles."),
    ).toBeVisible();
    await expect(page.getByText("November 26, 2026").first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Gallery", exact: true }).first()).toBeVisible();

    const enlarge = page.getByRole("button", { name: "View larger image: Portrait · Dusk" });
    await enlarge.click();
    const dialog = page.getByRole("dialog", { name: "Portrait · Dusk" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });
});
