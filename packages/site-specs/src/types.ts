export type HeaderPosition = "left" | "right";

export interface SiteHeaderItem {
  label: string;
  position: HeaderPosition;
  url: string;
}

/** CSS-like size / weight / line-height for one typography role. */
export interface TypographyRole {
  size: string;
  weight: string | number;
  lineHeight: string | number;
}

export type FontStackName = "sans" | "mono";

/** One family downloaded from Google Fonts and placed on one or both stacks. */
export interface WebFontFace {
  /** Google Fonts family name, e.g. `Noto Sans SC`. */
  family: string;
  /**
   * CSS2 axis list, e.g. `wght@100..900` or `ital,wght@0,100..900;1,100..900`.
   * Omit for a family that has only its default face.
   */
  axes?: string;
  /** Stacks that include this family, in the order of `webFonts.faces`. */
  stacks: readonly FontStackName[];
}

/**
 * Web fonts loaded from `fonts.googleapis.com` so every device uses the same faces.
 * `faces` order is the `font-family` order within each stack.
 */
export interface TypographyWebFonts {
  display: "auto" | "block" | "swap" | "fallback" | "optional";
  faces: readonly WebFontFace[];
}

export interface TypographyFamily {
  /** Derived sans stack: sans faces, then `sans-serif`. */
  sans: string[];
  /** Derived mono stack: mono faces, then `monospace`. */
  mono: string[];
}

/**
 * Site-wide typography design tokens.
 * Web fonts are Noto Sans from Google Fonts. Roles: body, h1–h6, inline code,
 * and mono (code blocks / monospace).
 */
export interface Typography {
  webFonts: TypographyWebFonts;
  family: TypographyFamily;
  body: TypographyRole;
  h1: TypographyRole;
  h2: TypographyRole;
  h3: TypographyRole;
  h4: TypographyRole;
  h5: TypographyRole;
  h6: TypographyRole;
  code: TypographyRole;
  mono: TypographyRole;
}

export interface SiteSpecs {
  title: string;
  /** Relative path to the source icon within the package (e.g. `./icon.png`). */
  icon: string;
  /**
   * Homepage MDX/MD path under `packages/` (e.g. `/contents/home-page.mdx`).
   * Leading slash is optional; resolved from the packages workspace root.
   */
  homePage: string;
  header: SiteHeaderItem[];
  typography: Typography;
}
