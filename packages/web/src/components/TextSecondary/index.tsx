import type { ReactNode } from "react";
import type { TextSecondaryProps } from "@moments/shared/types";
import styles from "./styles.module.css";

export type { TextSecondaryProps };

/** Muted secondary prose (`--ifm-color-emphasis-600`), e.g. page lede under a title. */
export function TextSecondary({ children }: TextSecondaryProps): ReactNode {
  return <p className={styles.root}>{children}</p>;
}
