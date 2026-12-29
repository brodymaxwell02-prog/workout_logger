import { expect, it } from 'vitest';
import { weekOf } from '@/domain/week';

const days = (d: Date, s: 'monday' | 'sunday') => weekOf(d, s).map((x) => `${x.getMonth() + 1}/${x.getDate()}`);

it('gives the seven days around a date', () => {
  const tue = new Date(2026, 11, 29, 23, 59);
  expect(days(tue, 'monday')).toEqual(['12/28', '12/29', '12/30', '12/31', '1/1', '1/2', '1/3']);
  expect(days(tue, 'sunday')).toEqual(['12/27', '12/28', '12/29', '12/30', '12/31', '1/1', '1/2']);
});
it('puts Sunday at the right end', () => {
  const sun = new Date(2027, 0, 3);
  expect(days(sun, 'monday')[6]).toBe('1/3');
  expect(days(sun, 'sunday')[0]).toBe('1/3');
});
it('is not thrown off when the clocks change', () => {
  expect(days(new Date(2026, 2, 8, 12), 'sunday')).toEqual(['3/8', '3/9', '3/10', '3/11', '3/12', '3/13', '3/14']);
});
