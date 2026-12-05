/** Prefetch about one viewport above/below the visible area. */
export const DEFERRED_IMAGE_ROOT_MARGIN = "100% 0px";

export type DeferredImageControllerOptions = {
  /** Skip IntersectionObserver and assign src immediately. */
  eager?: boolean;
  /** Called when shouldAssignSrc or showSkeleton changes. */
  onChange?: () => void;
};

export type DeferredImageController = {
  /** Whether the img may receive a requestable `src`. */
  readonly shouldAssignSrc: boolean;
  /** Whether the shimmer skeleton should remain visible. */
  readonly showSkeleton: boolean;
  /** Native loading attribute once src is assigned. */
  readonly imgLoading: "eager" | undefined;
  /** Start observing `element` (no-op when already loading or eager). */
  attach(element: Element): void;
  /** Disconnect any active observer. */
  detach(): void;
  /** Mark the image load complete and hide the skeleton. */
  notifyLoaded(): void;
};

/**
 * Viewport-deferred image load state. Keeps IntersectionObserver / eager /
 * skeleton rules out of the React component so unit tests can mock the observer.
 */
export function createDeferredImageController(
  options: DeferredImageControllerOptions = {},
): DeferredImageController {
  const eager = options.eager === true;
  let shouldAssignSrc = eager;
  let loaded = false;
  let observer: IntersectionObserver | null = null;

  function notify(): void {
    options.onChange?.();
  }

  function beginLoad(): void {
    if (shouldAssignSrc) {
      return;
    }
    shouldAssignSrc = true;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    notify();
  }

  return {
    get shouldAssignSrc() {
      return shouldAssignSrc;
    },
    get showSkeleton() {
      return !loaded;
    },
    get imgLoading() {
      return shouldAssignSrc ? "eager" : undefined;
    },
    attach(element: Element): void {
      if (shouldAssignSrc) {
        return;
      }
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            beginLoad();
          }
        },
        { rootMargin: DEFERRED_IMAGE_ROOT_MARGIN },
      );
      observer.observe(element);
    },
    detach(): void {
      observer?.disconnect();
      observer = null;
    },
    notifyLoaded(): void {
      if (loaded) {
        return;
      }
      loaded = true;
      notify();
    },
  };
}
