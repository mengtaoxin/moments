import { expect, test, type Locator, type Page } from "@playwright/test";

/** Card section: heading → title row → card. */
function coverLinkCard(page: Page, title: string) {
  return page.getByRole("heading", { name: title, exact: true }).locator("xpath=../..");
}

/** Cover image. The host mark is an img inside the title link, so it is not a cover. */
function coverImage(card: Locator) {
  return card.locator("xpath=.//img[not(ancestor::a)]");
}

/** Thumbnail box follows the file's own ratio: DeferredImage frame + no crop. */
async function coverBox(image: Locator) {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  return image.evaluate((node) => {
    const img = node as HTMLImageElement;
    const rect = img.getBoundingClientRect();
    const frame = img.parentElement;
    return {
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      renderedWidth: rect.width,
      renderedHeight: rect.height,
      frameAspectRatio: frame ? getComputedStyle(frame).aspectRatio : "",
    };
  });
}

function expectIntrinsicCover(box: Awaited<ReturnType<typeof coverBox>>) {
  expect(box.naturalHeight).toBeGreaterThan(0);
  expect(box.renderedWidth).toBeGreaterThan(0);
  expect(box.renderedHeight).toBeGreaterThan(0);
  const natural = box.naturalWidth / box.naturalHeight;
  const rendered = box.renderedWidth / box.renderedHeight;
  expect(Math.abs(rendered - natural)).toBeLessThan(0.02);
  // Build-injected width/height set aspect-ratio on the DeferredImage frame.
  const parts = box.frameAspectRatio.split("/").map((part) => Number(part.trim()));
  expect(parts).toHaveLength(2);
  const [frameWidth, frameHeight] = parts;
  expect(frameWidth).toBeGreaterThan(0);
  expect(frameHeight).toBeGreaterThan(0);
  expect(Math.abs(frameWidth! / frameHeight! - natural)).toBeLessThan(0.02);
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
    const whispersHeading = page.getByRole("heading", { name: "Whispers", level: 2 });
    const aboutHeading = page.getByRole("heading", { name: "About this site", level: 2 });
    await expect(whispersHeading).toBeVisible();
    await expect(aboutHeading).toBeVisible();
    await expect(page.getByText("This is a digital garden.")).toBeVisible();
    await expect(page.getByText("Have a nice day.")).toBeVisible();

    const whispers = page.locator("article").filter({ has: page.locator("time") });
    await expect(whispers).toHaveCount(3);
    await expect(page.getByText("感觉现在互联网上")).toBeVisible();
    await expect(page.getByText("上海的天气")).toBeVisible();
    await expect(page.getByText("今天又看了一遍四月是你的谎言")).toBeVisible();
    await expect(page.getByText("Cursor改名成Grok Build了")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "More whispers" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "More..." })).toHaveCount(0);
    await expect(page.locator("main hr")).toHaveCount(0);

    const whispersHeadingBox = await whispersHeading.boundingBox();
    const firstWhisperBox = await whispers.first().boundingBox();
    const lastWhisperBox = await whispers.last().boundingBox();
    const aboutHeadingBox = await aboutHeading.boundingBox();
    const introBox = await page.getByText("This is a digital garden.").boundingBox();
    expect(whispersHeadingBox).not.toBeNull();
    expect(firstWhisperBox).not.toBeNull();
    expect(lastWhisperBox).not.toBeNull();
    expect(aboutHeadingBox).not.toBeNull();
    expect(introBox).not.toBeNull();
    expect(whispersHeadingBox!.y).toBeLessThan(firstWhisperBox!.y);
    expect(lastWhisperBox!.y + lastWhisperBox!.height).toBeLessThan(aboutHeadingBox!.y);
    expect(aboutHeadingBox!.y).toBeLessThan(introBox!.y);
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
    const link = card.getByRole("link", { name: "Open in steampowered.com" });
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute(
      "href",
      "https://store.steampowered.com/app/648100/Raging_Loop/",
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link.locator("img")).toBeVisible();
    await expect
      .poll(() => link.locator("img").evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByRole("link", { name: "Raging Loop" })).toHaveCount(0);

    const botw = coverLinkCard(page, "荒野之息");
    const nintendo = botw.getByRole("link", { name: "Open in nintendo.com" });
    await expect(nintendo).toBeVisible();
    await expect(nintendo).toHaveAttribute(
      "href",
      "https://www.nintendo.com/us/store/products/the-legend-of-zelda-breath-of-the-wild-switch/",
    );
    await expect(nintendo).toHaveAttribute("target", "_blank");
    await expect(nintendo.locator("img")).toBeVisible();
    await expect
      .poll(() =>
        nintendo.locator("img").evaluate((node) => (node as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);

    const image = coverImage(card);
    await expect(image).toBeVisible();
    expect(await image.evaluate((node) => node.closest("a") !== null)).toBe(false);
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("anime list opens IMDb from the mark beside the title", async ({ page }) => {
    await page.goto("/pages/");
    await page.getByRole("link", { name: "Anime" }).click();
    await expect(page).toHaveURL(/\/pages\/anime\/?$/);
    await expect(page).toHaveTitle(/Anime/);

    const card = coverLinkCard(page, "Your Lie in April");
    const link = card.getByRole("link", { name: "Open in imdb.com" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "https://www.imdb.com/title/tt3895150/");
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link.locator("img")).toBeVisible();
    await expect
      .poll(() => link.locator("img").evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.getByRole("link", { name: "Your Lie in April" })).toHaveCount(0);

    const image = coverImage(card);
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
      const link = card.getByRole("link", { name: "Open in imdb.com" });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", show.href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link.locator("img")).toBeVisible();
      expect(await coverImage(card).evaluate((node) => node.closest("a") !== null)).toBe(false);
    }

    const image = coverImage(coverLinkCard(page, "Friends"));
    await expect(image).toBeVisible();
    const src = await image.getAttribute("src");
    expect(src).toBeTruthy();
    const cover = await page.request.get(new URL(src ?? "", page.url()).href);
    expect(cover.ok()).toBe(true);
  });

  test("tv series cover frames reserve space before the image decodes", async ({ page }) => {
    await page.route("**/*.{png,jpg,jpeg,webp,gif,avif}", () => {
      // Leave the request hanging so we measure the skeleton frame pre-decode.
    });

    await page.goto("/pages/tv-series/", { waitUntil: "domcontentloaded" });
    const image = coverImage(coverLinkCard(page, "Friends"));
    await expect(image).toBeAttached();

    const frame = await image.evaluate((node) => {
      const root = node.parentElement;
      const rect = root?.getBoundingClientRect();
      return {
        width: rect?.width ?? 0,
        height: rect?.height ?? 0,
        aspectRatio: root ? getComputedStyle(root).aspectRatio : "",
        naturalWidth: (node as HTMLImageElement).naturalWidth,
      };
    });

    expect(frame.naturalWidth).toBe(0);
    expect(frame.height).toBeGreaterThan(100);
    expect(frame.width).toBeGreaterThan(100);
    const parts = frame.aspectRatio.split("/").map((part) => Number(part.trim()));
    expect(parts).toHaveLength(2);
    expect(Math.abs(frame.width / frame.height - parts[0]! / parts[1]!)).toBeLessThan(0.02);
  });

  test("sample whisper links to the anime it is about", async ({ page }) => {
    await page.goto("/pages/whispers/");
    const card = page.locator("article").filter({ hasText: "今天又看了一遍四月是你的谎言" });
    const link = card.getByRole("link", { name: "Your Lie in April" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/pages/anime#your-lie-in-april");

    await page.goto("/pages/anime/");
    await expect(page.locator("#your-lie-in-april")).toHaveCount(1);
  });

  test("gallery covers share one height and keep each image's aspect ratio", async ({ page }) => {
    const paths = ["/pages/games/", "/pages/image-gallery/", "/pages/anime/", "/pages/tv-series/"];

    for (const path of paths) {
      await page.goto(path);
      const images = page.locator("article").locator("xpath=.//img[not(ancestor::a)]");
      await expect(images.first()).toBeVisible();
      const count = await images.count();
      expect(count).toBeGreaterThan(0);
      const boxes: Awaited<ReturnType<typeof coverBox>>[] = [];
      for (let index = 0; index < count; index += 1) {
        const box = await coverBox(images.nth(index));
        expectIntrinsicCover(box);
        boxes.push(box);
      }

      const heights = boxes.map((box) => box.renderedHeight);
      expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);

      const ratios = boxes.map((box) => box.naturalWidth / box.naturalHeight);
      const widths = boxes.map((box) => box.renderedWidth);
      if (Math.max(...ratios) - Math.min(...ratios) > 0.02) {
        expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(4);
      }
    }
  });

  test("image gallery loads", async ({ page }) => {
    await page.goto("/pages/image-gallery/");
    await expect(page).toHaveTitle(/Images/);
    await expect(page.getByRole("heading", { name: "Images", exact: true })).toBeVisible();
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
    await expect(page.getByRole("link", { name: "Images", exact: true }).first()).toBeVisible();

    const enlarge = page.getByRole("button", { name: "View larger image: Portrait · Dusk" });
    await enlarge.click();
    const dialog = page.getByRole("dialog", { name: "Portrait · Dusk" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });
});
