import { describe, expect, it } from 'vitest';
import { findScheduleConflict } from './schedule.util.js';

describe('findScheduleConflict', () => {
  it('accepts a well-formed schedule', () => {
    expect(
      findScheduleConflict([
        { weekday: 6, startMinute: 540, endMinute: 720 },
        { weekday: 6, startMinute: 780, endMinute: 1020 },
      ]),
    ).toBeNull();
  });

  it('accepts back-to-back windows', () => {
    expect(
      findScheduleConflict([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 1, startMinute: 720, endMinute: 900 },
      ]),
    ).toBeNull();
  });

  it('rejects a window that ends before it starts', () => {
    expect(
      findScheduleConflict([{ weekday: 1, startMinute: 900, endMinute: 540 }]),
    ).toMatch(/ends before it starts/);
  });

  it('rejects overlapping windows on the same weekday', () => {
    expect(
      findScheduleConflict([
        { weekday: 2, startMinute: 540, endMinute: 720 },
        { weekday: 2, startMinute: 700, endMinute: 900 },
      ]),
    ).toMatch(/overlap on weekday 2/);
  });

  it('allows the same minutes on different weekdays', () => {
    expect(
      findScheduleConflict([
        { weekday: 1, startMinute: 540, endMinute: 720 },
        { weekday: 3, startMinute: 540, endMinute: 720 },
      ]),
    ).toBeNull();
  });
});
