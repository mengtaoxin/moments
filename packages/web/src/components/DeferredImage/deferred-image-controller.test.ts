import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import {
  DEFERRED_IMAGE_ROOT_MARGIN,
  createDeferredImageController,
} from "./deferred-image-controller.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void | Promise<void>): void {
  void registerTest(name, body);
}

type MockObserverInstance = {
  callback: IntersectionObserverCallback;
  options: IntersectionObserverInit | undefined;
  observed: Element[];
  disconnected: boolean;
  observe: (element: Element) => void;
  unobserve: (element: Element) => void;
  disconnect: () => void;
  takeRecords: () => IntersectionObserverEntry[];
  root: Element | Document | null;
  rootMargin: string;
  thresholds: ReadonlyArray<number>;
};

function installMockIntersectionObserver(): {
  instances: MockObserverInstance[];
  restore: () => void;
} {
  const instances: MockObserverInstance[] = [];
  const previous = globalThis.IntersectionObserver;

  class MockIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null;
    readonly rootMargin: string;
    readonly scrollMargin: string = "0px";
    readonly thresholds: ReadonlyArray<number>;
    callback: IntersectionObserverCallback;
    options: IntersectionObserverInit | undefined;
    observed: Element[] = [];
    disconnected = false;

    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.callback = callback;
      this.options = options;
      this.rootMargin = options?.rootMargin ?? "0px";
      this.thresholds = Array.isArray(options?.threshold)
        ? options.threshold
        : [options?.threshold ?? 0];
      instances.push(this);
    }

    observe(element: Element): void {
      this.observed.push(element);
    }

    unobserve(): void {}

    disconnect(): void {
      this.disconnected = true;
    }

    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }

  globalThis.IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;

  return {
    instances,
    restore: () => {
      globalThis.IntersectionObserver = previous;
    },
  };
}

function fakeElement(): Element {
  return { nodeType: 1 } as Element;
}

function triggerIntersecting(instance: MockObserverInstance, isIntersecting: boolean): void {
  instance.callback(
    [
      {
        isIntersecting,
        intersectionRatio: isIntersecting ? 1 : 0,
        boundingClientRect: {} as DOMRectReadOnly,
        intersectionRect: {} as DOMRectReadOnly,
        rootBounds: null,
        target: instance.observed[0] ?? fakeElement(),
        time: 0,
      },
    ],
    instance as unknown as IntersectionObserver,
  );
}

test("deferred controller does not assign src until the target intersects", () => {
  const mock = installMockIntersectionObserver();
  try {
    let updates = 0;
    const controller = createDeferredImageController({
      onChange: () => {
        updates += 1;
      },
    });
    const target = fakeElement();

    controller.attach(target);

    assert.equal(controller.shouldAssignSrc, false);
    assert.equal(controller.showSkeleton, true);
    assert.equal(mock.instances.length, 1);
    assert.equal(mock.instances[0]?.options?.rootMargin, DEFERRED_IMAGE_ROOT_MARGIN);
    assert.deepEqual(mock.instances[0]?.observed, [target]);

    triggerIntersecting(mock.instances[0]!, false);
    assert.equal(controller.shouldAssignSrc, false);
    assert.equal(updates, 0);

    triggerIntersecting(mock.instances[0]!, true);
    assert.equal(controller.shouldAssignSrc, true);
    assert.equal(controller.imgLoading, "eager");
    assert.equal(controller.showSkeleton, true);
    assert.equal(updates, 1);
    assert.equal(mock.instances[0]?.disconnected, true);
  } finally {
    mock.restore();
  }
});

test("eager deferred controller assigns src immediately and skips observation", () => {
  const mock = installMockIntersectionObserver();
  try {
    const controller = createDeferredImageController({ eager: true });
    const target = fakeElement();

    controller.attach(target);

    assert.equal(controller.shouldAssignSrc, true);
    assert.equal(controller.imgLoading, "eager");
    assert.equal(controller.showSkeleton, true);
    assert.equal(mock.instances.length, 0);
  } finally {
    mock.restore();
  }
});

test("notifyLoaded ends the skeleton after src assignment", () => {
  const mock = installMockIntersectionObserver();
  try {
    let updates = 0;
    const controller = createDeferredImageController({
      eager: true,
      onChange: () => {
        updates += 1;
      },
    });

    assert.equal(controller.showSkeleton, true);
    controller.notifyLoaded();
    assert.equal(controller.showSkeleton, false);
    assert.equal(updates, 1);
  } finally {
    mock.restore();
  }
});

test("detach disconnects the observer", () => {
  const mock = installMockIntersectionObserver();
  try {
    const controller = createDeferredImageController();
    controller.attach(fakeElement());
    assert.equal(mock.instances.length, 1);
    controller.detach();
    assert.equal(mock.instances[0]?.disconnected, true);
  } finally {
    mock.restore();
  }
});
