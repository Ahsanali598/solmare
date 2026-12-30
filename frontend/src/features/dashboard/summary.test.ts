import { describe, expect, it } from 'vitest';
import type { VillaWeek } from '../../api/types';
import { greeting, occupancyThisWeek, occupancyTonight } from './summary';

const villa = (...booked: boolean[]): VillaWeek => ({ villa: { id: 'v', name: 'V', place: 'P', photo: 'p' }, booked });

describe('dashboard summary', () => {
  it('rounds occupancy to a whole percentage', () => {
    const week = [villa(true, true), villa(false, true), villa(true, true)];
    expect(occupancyTonight(week)).toBe(67);
    expect(occupancyThisWeek(week)).toBe(83);
  });

  it('shows zero rather than failing when there are no villas', () => {
    expect(occupancyTonight([])).toBe(0);
    expect(occupancyThisWeek([])).toBe(0);
  });

  it.each([[0, 'Good morning'], [11, 'Good morning'], [12, 'Good afternoon'], [18, 'Good evening']])('at %i:00 says %s', (hour, words) => {
    expect(greeting(new Date(2026, 5, 1, hour))).toBe(words);
  });
});
