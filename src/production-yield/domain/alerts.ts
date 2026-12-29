import { type AlertStep, checkAlertStep } from '../../shared/alertSteps';
import { type Result, accept, refuse } from '../../shared/result';
import type { ThresholdAlert } from './types';

/** Acknowledges or closes a production alert and keeps the note. */
export function moveAlert(
  alerts: ThresholdAlert[],
  alertId: string,
  next: AlertStep,
  note: string
): Result<ThresholdAlert[]> {
  const alert = alerts.find((a) => a.id === alertId);
  if (!alert) return refuse(`Alert ${alertId} is not recorded.`);
  const problem = checkAlertStep(alert.status, next, note);
  if (problem) return refuse(problem);
  const moved = { ...alert, status: next, auditNote: note.trim() || alert.auditNote };
  return accept(alerts.map((a) => (a.id === alertId ? moved : a)));
}
