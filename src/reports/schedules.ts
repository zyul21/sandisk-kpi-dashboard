export interface ReportSchedule {
  id: string;
  name: string;
  frequency: 'Daily' | 'Weekly';
  format: 'PDF' | 'Excel';
  recipients: string;
  nextRun: string;
  lastGenerated: string;
  enabled: boolean;
}

export const INITIAL_REPORT_SCHEDULES: ReportSchedule[] = [
  {
    id: 'SCH-01',
    name: 'Daily Shift KPI & FG Blockage Summary',
    frequency: 'Daily',
    format: 'PDF',
    recipients: 'fab-managers@sandisk.example.com, qa-leads@sandisk.example.com',
    nextRun: 'Daily at 07:00',
    lastGenerated: 'Not run yet',
    enabled: true,
  },
  {
    id: 'SCH-02',
    name: 'Weekly Multi-Plant Yield & AI RCA Workbook',
    frequency: 'Weekly',
    format: 'Excel',
    recipients: 'ops-director@sandisk.example.com, erp-analytics@sandisk.example.com',
    nextRun: 'Every Monday at 08:00',
    lastGenerated: 'Not run yet',
    enabled: true,
  },
];
