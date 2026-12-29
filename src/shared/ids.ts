/** The next free number for IDs such as "PRD-0012". */
export function nextNumber(ids: string[], prefix: string): number {
  return (
    ids.reduce((max, id) => {
      const n = id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN;
      return Number.isInteger(n) && n > max ? n : max;
    }, 0) + 1
  );
}
