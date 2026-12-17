import { TRADE_STYLES } from '@/constants';
import { cx } from '@/lib/utils';
import type { Trade } from '@/types';

export function TradeBadge({ trade }: { trade: Trade }) {
  const style = TRADE_STYLES[trade];
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1', style.badge)}>
      <span aria-hidden>{style.icon}</span> {trade}
    </span>
  );
}
