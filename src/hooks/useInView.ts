import { useEffect, useState } from 'react';

/**
 * Becomes true the first time the element scrolls into view, and stays true.
 * Use it as a callback ref: `const [ref, inView] = useInView<HTMLDivElement>()`, then `<div ref={ref}>`.
 */
export function useInView<T extends Element>(rootMargin = '0px 0px -10% 0px') {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!node || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, inView, rootMargin]);

  return [setNode, inView] as const;
}
