import { expect, it } from 'vitest';
import { period, years } from '@/bll/period';

it('writes periods in both languages', () => {
  expect(period('2020-07', '2023-07', 'fr')).toBe('juillet 2020 à juillet 2023');
  expect(period('2020-07', '2020-07', 'en')).toBe('July 2020');
  expect(years('2020-07', '2023-07')).toBe('2020\u20132023');
  expect(years('2026-01', '2026-12')).toBe('2026');
});
