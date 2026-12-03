import type { FontStackName, TypographyFamily, TypographyWebFonts } from "./types.ts";

/** Stylesheet host for the Google Fonts CSS API. */
export const googleFontsStylesheetOrigin = "https://fonts.googleapis.com";

/** Font-file host referenced by the Google Fonts stylesheet. */
export const googleFontsFileOrigin = "https://fonts.gstatic.com";

/**
 * CSS2 stylesheet URL for these faces.
 * Axis punctuation stays literal; Google Fonts treats encoded commas as a different request.
 */
export function googleFontsStylesheetHref(webFonts: TypographyWebFonts): string {
  const families = webFonts.faces.map((face) => {
    const name = encodeURIComponent(face.family).replaceAll("%20", "+");
    return face.axes === undefined ? `family=${name}` : `family=${name}:${face.axes}`;
  });
  return `${googleFontsStylesheetOrigin}/css2?${families.join("&")}&display=${webFonts.display}`;
}

/** Font stacks in face-list order, with one generic family at the end of each. */
export function fontStacksFromWebFonts(webFonts: TypographyWebFonts): TypographyFamily {
  const namesFor = (stack: FontStackName): string[] =>
    webFonts.faces.filter((face) => face.stacks.includes(stack)).map((face) => face.family);

  return {
    sans: [...namesFor("sans"), "sans-serif"],
    mono: [...namesFor("mono"), "monospace"],
  };
}
