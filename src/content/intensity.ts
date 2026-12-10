import { Intensity } from '../domain/notificationPlan';

export const INTENSITY_OPTIONS: { value: Intensity; label: string }[] = [
  { value: 'calm', label: 'Sakin' },
  { value: 'normal', label: 'Normal' },
  { value: 'insistent', label: 'Israrcı' },
];

export const INTENSITY_HELP: Record<Intensity, string> = {
  calm: 'Yalnızca nazik vakit hatırlatmaları.',
  normal: 'Nazik hatırlatmalar ve günde en fazla 1 esprili bildirim.',
  insistent: 'Nazik hatırlatmalar ve günde en fazla 3 esprili bildirim.',
};
