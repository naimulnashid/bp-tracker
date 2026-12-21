import { eachDayOfInterval, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from 'date-fns';

/**
 * Weeks (Saturday-Friday) covering the given month, including the leading and
 * trailing days that pad the first and last weeks. Pure, so it is unit-tested.
 */
export function monthGrid(month: Date): Date[][] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 6 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 6 });
  const days = eachDayOfInterval({ start, end });
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}
