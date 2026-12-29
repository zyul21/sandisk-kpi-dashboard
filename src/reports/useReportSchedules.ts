import { useState } from 'react';
import { type AppUser, can } from '../users/domain/users';
import { INITIAL_REPORT_SCHEDULES, type ReportSchedule } from './schedules';

export function useReportSchedules(user: AppUser) {
  const [schedules, setSchedules] = useState<ReportSchedule[]>(INITIAL_REPORT_SCHEDULES);

  const change = (id: string, update: (schedule: ReportSchedule) => Partial<ReportSchedule>) =>
    setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, ...update(s) } : s)));

  return {
    schedules,
    toggle: (id: string) => {
      if (can(user.role, 'manageSchedules')) change(id, (s) => ({ enabled: !s.enabled }));
    },
    markAsRun: (id: string) => {
      const now = new Date();
      change(id, () => ({
        lastGenerated: `${now.toLocaleDateString('en-CA')} ${now.toTimeString().slice(0, 5)}`,
      }));
    },
  };
}
