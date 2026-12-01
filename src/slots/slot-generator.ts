import { DateTime } from 'luxon';

export interface WorkingWindow {
  weekday: number;
  startMinute: number;
  endMinute: number;
}

export interface BusyInterval {
  startsAt: Date;
  endsAt: Date;
}

export interface TimeRange {
  startsAt: Date;
  endsAt: Date;
}

export interface GenerateSlotsOptions {
  /** Calendar date in the provider timezone, formatted as YYYY-MM-DD. */
  date: string;
  timezone: string;
  durationMin: number;
  stepMin: number;
  windows: WorkingWindow[];
  busy?: BusyInterval[];
  now?: Date;
}

/**
 * Pure slot calculation. It has no database or framework dependency, so the
 * business rule can be unit tested in isolation and reused when validating a
 * booking request.
 */
export function generateSlots(options: GenerateSlotsOptions): TimeRange[] {
  const { date, timezone, durationMin, stepMin, windows } = options;
  const busy = options.busy ?? [];
  const now = options.now ?? new Date();

  if (durationMin <= 0 || stepMin <= 0) {
    throw new RangeError('durationMin and stepMin must be positive');
  }

  const day = DateTime.fromISO(date, { zone: timezone }).startOf('day');

  if (!day.isValid) {
    throw new RangeError(`Invalid date: ${date}`);
  }

  const slots: TimeRange[] = [];
  const seen = new Set<number>();

  for (const window of windows) {
    if (window.weekday !== day.weekday) {
      continue;
    }

    for (
      let minute = window.startMinute;
      minute + durationMin <= window.endMinute;
      minute += stepMin
    ) {
      const start = day.plus({ minutes: minute });
      const end = start.plus({ minutes: durationMin });
      const startMs = start.toMillis();
      const endMs = end.toMillis();

      if (startMs <= now.getTime()) {
        continue;
      }

      const overlaps = busy.some(
        (interval) =>
          startMs < interval.endsAt.getTime() &&
          endMs > interval.startsAt.getTime(),
      );

      if (overlaps || seen.has(startMs)) {
        continue;
      }

      seen.add(startMs);
      slots.push({ startsAt: new Date(startMs), endsAt: new Date(endMs) });
    }
  }

  return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}
