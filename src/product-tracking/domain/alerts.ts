import { type AlertStep, checkAlertStep } from '../../shared/alertSteps';
import { nextNumber } from '../../shared/ids';
import { type Result, accept, refuse } from '../../shared/result';
import type {
  ProductAlert,
  ProductAlertLogEntry,
  ProductCondition,
  TrackingEvent,
  TrackingState,
} from './types';

/** Opens an alert when a product becomes Damaged or Missing, and logs later condition changes on it. */
export function alertsAfterChange(
  alerts: ProductAlert[],
  productId: string,
  previous: ProductCondition,
  event: TrackingEvent
): ProductAlert[] {
  const { condition } = event;
  if (condition === previous) return alerts;

  const updated = alerts.map((alert): ProductAlert =>
    alert.productId === productId && alert.status !== 'CLOSED'
      ? {
          ...alert,
          log: [
            ...alert.log,
            {
              at: event.at,
              by: event.by,
              action: `Condition changed from ${previous} to ${condition}`,
              note: event.note,
            },
          ],
        }
      : alert
  );

  if (condition === 'Good') return updated;
  const alreadyOpen = alerts.some(
    (a) => a.productId === productId && a.type === condition && a.status !== 'CLOSED'
  );
  if (alreadyOpen) return updated;

  const n = nextNumber(alerts.map((a) => a.id), 'PAL-');
  const opened: ProductAlert = {
    id: `PAL-${String(n).padStart(4, '0')}`,
    productId,
    type: condition,
    status: 'OPEN',
    log: [
      { at: event.at, by: event.by, action: `Marked as ${condition}`, note: event.note },
    ],
  };
  return [opened, ...updated];
}

/** Acknowledges or closes an alert and adds it to the alert's log. */
export function moveAlert(
  state: TrackingState,
  alertId: string,
  next: AlertStep,
  entry: Omit<ProductAlertLogEntry, 'action'>
): Result<TrackingState> {
  const alert = state.alerts.find((a) => a.id === alertId);
  if (!alert) return refuse(`Alert ${alertId} is not recorded.`);
  const problem = checkAlertStep(alert.status, next, entry.note);
  if (problem) return refuse(problem);

  const moved: ProductAlert = {
    ...alert,
    status: next,
    log: [
      ...alert.log,
      {
        ...entry,
        note: entry.note.trim(),
        action: next === 'CLOSED' ? 'Closed' : 'Acknowledged',
      },
    ],
  };
  return accept({ ...state, alerts: state.alerts.map((a) => (a.id === alertId ? moved : a)) });
}
