import { File, Paths } from 'expo-file-system';
import * as Linking from 'expo-linking';
import * as Sharing from 'expo-sharing';
import { buildIcs, googleCalendarUrl, icsFileName } from '../domain/calendarExport';
import { ReligiousDay } from '../domain/religiousDays';

/**
 * .ics dosyasını yazıp paylaşım sayfasını açar. iPhone'da "Takvim"e dokununca "Tümünü ekle" çıkar;
 * Android'de Google Takvim ya da cihazın takvim uygulaması dosyayı içe aktarır.
 */
export async function addToCalendar(days: ReligiousDay[]): Promise<void> {
  const file = new File(Paths.cache, icsFileName(days));
  file.create({ overwrite: true });
  await file.write(buildIcs(days, Date.now()));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Paylaşım bu cihazda kullanılamıyor');
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle: 'Takvime ekle' });
}

export async function openGoogleCalendar(day: ReligiousDay): Promise<void> {
  await Linking.openURL(googleCalendarUrl(day));
}
