import { DayTimes } from '../types';

export function mkDay(date: string, hijri: DayTimes['hijri'] = null): DayTimes {
  const at = (h: number, m: number) => {
    const [y, mo, d] = date.split('-').map(Number);
    return new Date(y, mo - 1, d, h, m).getTime();
  };
  return { date, imsak: at(6, 39), sunrise: at(8, 11), dhuhr: at(13, 2), asr: at(15, 23), maghrib: at(17, 42), isha: at(19, 9), hijri, source: 'adhan-js' };
}

export const at = (date: string, h: number, m: number) => {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m).getTime();
};
