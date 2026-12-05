import type { ReactNode } from "react";
import type { SizedImage } from "@moments/shared/types";
import { DeferredImage } from "../DeferredImage";
import styles from "./styles.module.css";

function ExternalMark(): ReactNode {
  return (
    <svg className={styles.external} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 17 17 7M9 7h8v8"
      />
    </svg>
  );
}

/** Host mark from host-infos, or a plain arrow when the URL host is not listed. */
export function ExternalLinkIcon({ icon }: { icon?: SizedImage }): ReactNode {
  if (icon) {
    return (
      <DeferredImage
        className={styles.host}
        src={icon.src}
        alt=""
        width={icon.width}
        height={icon.height}
      />
    );
  }
  return <ExternalMark />;
}
