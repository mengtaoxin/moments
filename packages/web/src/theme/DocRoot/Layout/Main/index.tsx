import type { ReactNode } from "react";
import clsx from "clsx";
import type { Props } from "@theme/DocRoot/Layout/Main";

import styles from "./styles.module.css";

export default function DocRootLayoutMain({
  hiddenSidebarContainer: _hiddenSidebarContainer,
  children,
}: Props): ReactNode {
  return (
    <main className={styles.docMainContainer}>
      <div
        className={clsx(
          "container",
          "padding-top--md",
          "padding-bottom--lg",
          styles.docItemWrapper,
        )}
      >
        {children}
      </div>
    </main>
  );
}
