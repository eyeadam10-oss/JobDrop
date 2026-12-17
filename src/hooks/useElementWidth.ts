import { useEffect, useState } from 'react';

/** The element's current width in pixels, updated when it resizes. Use the first value as a callback ref. */
export function useElementWidth<T extends HTMLElement>(fallback = 600) {
  const [node, setNode] = useState<T | null>(null);
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    if (!node) return;
    setWidth(node.clientWidth || fallback);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || fallback));
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, fallback]);

  return [setNode, width] as const;
}
