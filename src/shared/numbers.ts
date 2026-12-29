/** Percentage with one decimal, or null when there is nothing to measure. */
export function percentOf(count: number, total: number): number | null {
  return total === 0 ? null : Math.round((count / total) * 1000) / 10;
}
