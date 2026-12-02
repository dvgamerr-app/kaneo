let tail: Promise<unknown> = Promise.resolve();

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Runs drawing jobs one at a time, each in its own task, so a page full of
 * diagrams draws them one by one instead of locking the page until all are done.
 */
export function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = tail.then(nextTask).then(job);
  tail = run.catch(() => undefined);
  return run;
}

/** Resolves once `element` comes near the viewport. Returns a cancel function. */
export function whenVisible(element: Element, onVisible: () => void) {
  if (typeof IntersectionObserver === "undefined") {
    onVisible();
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      onVisible();
    },
    { rootMargin: "300px 0px" },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
