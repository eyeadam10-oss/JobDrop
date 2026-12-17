import type { CSSProperties, ReactNode } from 'react';
import { useInView } from '@/hooks/useInView';
import { cx } from '@/lib/utils';

interface Props {
  children: ReactNode;
  className?: string;
  /** Milliseconds to wait before fading in, for staggered groups. */
  delay?: number;
}

/** Fades and slides its content in the first time it scrolls into view. */
export function Reveal({ children, className, delay = 0 }: Props) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const style: CSSProperties | undefined = delay ? { transitionDelay: `${delay}ms` } : undefined;
  return (
    <div ref={ref} className={cx('reveal', inView && 'is-visible', className)} style={style}>
      {children}
    </div>
  );
}
