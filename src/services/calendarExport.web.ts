import { buildIcs, googleCalendarUrl, icsFileName } from '../domain/calendarExport';
import { ReligiousDay } from '../domain/religiousDays';

/** Web: .ics dosyasını indirir; açınca bilgisayarın takvim uygulaması içe aktarır. */
export async function addToCalendar(days: ReligiousDay[]): Promise<void> {
  const blob = new Blob([buildIcs(days, Date.now())], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = icsFileName(days);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function openGoogleCalendar(day: ReligiousDay): Promise<void> {
  window.open(googleCalendarUrl(day), '_blank', 'noopener');
}
