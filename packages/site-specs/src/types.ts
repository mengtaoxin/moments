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

export interface TypographyFamily {
  /** Ordered sans stack (Latin UI → Chinese → Japanese → generic). */
  sans: string[];
  /** Ordered monospace stack. */
  mono: string[];
}

/**
 * Site-wide typography design tokens.
 * Roles: body, h1–h6, inline code, and mono (code blocks / monospace).
 */
export interface Typography {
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
