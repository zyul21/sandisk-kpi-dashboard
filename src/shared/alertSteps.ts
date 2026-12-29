/** Every alert in the system goes from open, to acknowledged, to closed. */
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED';
export type AlertStep = Exclude<AlertStatus, 'OPEN'>;

/** Returns the reason an alert cannot take this step, or null when it can. */
export function checkAlertStep(current: AlertStatus, next: AlertStep, note: string): string | null {
  if (current === 'CLOSED') return 'This alert is already closed.';
  if (current === next) return 'This alert is already acknowledged.';
  if (next === 'CLOSED' && !note.trim()) return 'Add a note that says how this was solved.';
  return null;
}
