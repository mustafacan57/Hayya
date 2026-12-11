import { Easing, Keyframe } from 'react-native-reanimated';
import { MOTION } from '../theme';

/** Alt sayfa (bottom sheet) girişi: arka plan solar, sayfa aşağıdan ease-out ile kayar. Yalnızca transform/opacity. */
export const SHEET_IN = new Keyframe({
  0: { opacity: 0.6, transform: [{ translateY: 260 }] },
  100: { opacity: 1, transform: [{ translateY: 0 }], easing: Easing.out(Easing.cubic) },
}).duration(MOTION.slow);
