export interface ScheduleEntry {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

/**
 * Returns a human-readable problem description, or null when the schedule is
 * valid. Kept pure so it can be unit tested without a database.
 */
export function findScheduleConflict(hours: ScheduleEntry[]): string | null {
  for (const hour of hours) {
    if (hour.endMinute <= hour.startMinute) {
      return `Working hour on weekday ${hour.weekday} ends before it starts`;
    }
  }

  const byWeekday = new Map<number, ScheduleEntry[]>();

  for (const hour of hours) {
    const entries = byWeekday.get(hour.weekday) ?? [];
    entries.push(hour);
    byWeekday.set(hour.weekday, entries);
  }

  for (const [weekday, entries] of byWeekday) {
    const sorted = [...entries].sort((a, b) => a.startMinute - b.startMinute);

    for (let i = 1; i < sorted.length; i += 1) {
      const previous = sorted[i - 1];
      const current = sorted[i];

      if (previous && current && current.startMinute < previous.endMinute) {
        return `Working hours overlap on weekday ${weekday}`;
      }
    }
  }

  return null;
}
