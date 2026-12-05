import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { clsx } from "clsx";
import {
  createDeferredImageController,
  type DeferredImageController,
} from "./deferred-image-controller.ts";
import styles from "./styles.module.css";

export type DeferredImageProps = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  /** Skip IntersectionObserver and assign src immediately (e.g. lightbox). */
  eager?: boolean;
};

/**
 * Aspect-ratio skeleton + viewport-deferred (or eager) image load.
 * Intrinsic width/height must be injected at build time.
 */
export function DeferredImage({
  src,
  alt,
  width,
  height,
  className,
  eager = false,
}: DeferredImageProps): ReactNode {
  const rootRef = useRef<HTMLSpanElement>(null);
  const [, setTick] = useState(0);
  const controllerRef = useRef<DeferredImageController | null>(null);

  if (controllerRef.current === null) {
    controllerRef.current = createDeferredImageController({
      eager,
      onChange: () => setTick((n) => n + 1),
    });
  }

  const controller = controllerRef.current;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return undefined;
    }
    controller.attach(root);
    return () => {
      controller.detach();
    };
  }, [controller]);

  const assignedSrc = controller.shouldAssignSrc ? src : undefined;
  const showSkeleton = controller.showSkeleton;
  // Aspect-ratio + consumer height/width (not the in-flow img) reserve the box
  // before decode. Chromium still sizes a loading <img> to 0×0 under max-content
  // parents even when width/height attributes are set.
  const rootStyle = {
    aspectRatio: `${width} / ${height}`,
    ["--deferred-image-w" as string]: width,
    ["--deferred-image-h" as string]: height,
  } satisfies CSSProperties;

  return (
    <span
      ref={rootRef}
      className={clsx(styles.root, className)}
      style={rootStyle}
      aria-busy={showSkeleton || undefined}
    >
      {showSkeleton ? <span className={styles.shimmer} aria-hidden="true" /> : null}
      <img
        className={clsx(styles.image, !showSkeleton && styles.imageVisible)}
        src={assignedSrc}
        alt={alt}
        width={width}
        height={height}
        loading={controller.imgLoading}
        decoding="async"
        onLoad={() => {
          controller.notifyLoaded();
        }}
      />
    </span>
  );
}
