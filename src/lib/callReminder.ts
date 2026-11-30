import { ScheduledCall } from '@/types';

/**
 * Parses a ScheduledCall's YYYY-MM-DD date and HH:mm time into a local Date.
 */
export function parseScheduledCallDateTime(scheduledCall?: ScheduledCall | null): Date | null {
  if (!scheduledCall?.date || !scheduledCall?.time) return null;
  const dateParts = scheduledCall.date.split('-').map(Number);
  const timeParts = scheduledCall.time.split(':').map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;

  const [year, month, day] = dateParts;
  const [hours, minutes] = timeParts;
  if ([year, month, day, hours, minutes].some((n) => Number.isNaN(n))) return null;

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/**
 * Returns minutes remaining until the scheduled call, or null if invalid/completed/cancelled.
 */
export function getMinutesUntilCall(scheduledCall?: ScheduledCall | null, nowMs = Date.now()): number | null {
  if (!scheduledCall) return null;
  if (scheduledCall.status === 'Completed' || scheduledCall.status === 'Cancelled') return null;

  const target = parseScheduledCallDateTime(scheduledCall);
  if (!target) return null;

  return Math.ceil((target.getTime() - nowMs) / 60000);
}

/**
 * Returns true if the scheduled call is within the 30-minute advance reminder window (0 to 30 mins before).
 */
export function isWithinReminderWindow(
  scheduledCall?: ScheduledCall | null,
  windowMinutes = 30,
  nowMs = Date.now()
): boolean {
  const mins = getMinutesUntilCall(scheduledCall, nowMs);
  return mins !== null && mins >= 0 && mins <= windowMinutes;
}

/**
 * Unique key per lead + booked date/time so reminders re-arm if rescheduled.
 */
export function getReminderKey(leadId: string, scheduledCall: ScheduledCall): string {
  return `reminder_${leadId}_${scheduledCall.date}_${scheduledCall.time}`;
}
