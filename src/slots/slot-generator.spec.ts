import { describe, expect, it } from 'vitest';
import { generateSlots } from './slot-generator.js';

// 2026-12-07 is a Monday (ISO weekday 1).
const DATE = '2026-12-07';
const TEHRAN = 'Asia/Tehran';

const mondayWindow = { weekday: 1, startMinute: 9 * 60, endMinute: 12 * 60 };

function startsInTehran(slots: { startsAt: Date }[]): string[] {
  return slots.map((slot) =>
    slot.startsAt.toLocaleTimeString('en-GB', {
      timeZone: TEHRAN,
      hour: '2-digit',
      minute: '2-digit',
    }),
  );
}

describe('generateSlots', () => {
  it('creates starts inside the working window at the configured step', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [mondayWindow],
      now: new Date(0),
    });

    expect(startsInTehran(slots)).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
    ]);
  });

  it('stores UTC instants that match the provider timezone', () => {
    const [first] = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [mondayWindow],
      now: new Date(0),
    });

    // Tehran is UTC+03:30 all year, so 09:00 local is 05:30 UTC.
    expect(first?.startsAt.toISOString()).toBe('2026-12-07T05:30:00.000Z');
  });

  it('only offers starts that leave room for the full duration', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 45,
      stepMin: 30,
      windows: [mondayWindow],
      now: new Date(0),
    });

    const last = slots.at(-1);
    expect(last?.startsAt.toISOString()).toBe('2026-12-07T07:30:00.000Z'); // 11:00 local
    expect(last?.endsAt.toISOString()).toBe('2026-12-07T08:15:00.000Z');
  });

  it('ignores windows that belong to another weekday', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [{ weekday: 2, startMinute: 540, endMinute: 720 }],
      now: new Date(0),
    });

    expect(slots).toEqual([]);
  });

  it('drops starts that overlap an existing booking', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [mondayWindow],
      busy: [
        {
          startsAt: new Date('2026-12-07T06:00:00.000Z'), // 09:30 local
          endsAt: new Date('2026-12-07T06:30:00.000Z'),
        },
      ],
      now: new Date(0),
    });

    expect(startsInTehran(slots)).toEqual([
      '09:00',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
    ]);
  });

  it('does not drop a slot that only touches the booking boundary', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [mondayWindow],
      busy: [
        {
          startsAt: new Date('2026-12-07T06:30:00.000Z'), // 10:00 local
          endsAt: new Date('2026-12-07T07:00:00.000Z'),
        },
      ],
      now: new Date(0),
    });

    expect(startsInTehran(slots)).toContain('09:30');
    expect(startsInTehran(slots)).toContain('10:30');
    expect(startsInTehran(slots)).not.toContain('10:00');
  });

  it('hides starts that are already in the past', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [mondayWindow],
      now: new Date('2026-12-07T06:00:00.000Z'), // 09:30 local
    });

    expect(startsInTehran(slots)).toEqual(['10:00', '10:30', '11:00', '11:30']);
  });

  it('removes duplicates when two windows overlap', () => {
    const slots = generateSlots({
      date: DATE,
      timezone: TEHRAN,
      durationMin: 30,
      stepMin: 30,
      windows: [
        mondayWindow,
        { weekday: 1, startMinute: 9 * 60, endMinute: 10 * 60 },
      ],
      now: new Date(0),
    });

    const starts = slots.map((slot) => slot.startsAt.toISOString());
    expect(new Set(starts).size).toBe(starts.length);
  });

  it('rejects an invalid date', () => {
    expect(() =>
      generateSlots({
        date: 'not-a-date',
        timezone: TEHRAN,
        durationMin: 30,
        stepMin: 30,
        windows: [mondayWindow],
        now: new Date(0),
      }),
    ).toThrow(RangeError);
  });
});
