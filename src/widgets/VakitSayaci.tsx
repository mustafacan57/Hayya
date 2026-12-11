import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, frame, monospacedDigit, multilineTextAlignment, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, LiveActivityEnvironment } from 'expo-widgets';

/**
 * Vakit çıkmadan önceki son 30 dakikanın canlı sayacı (iPhone Dynamic Island ve kilit ekranı).
 * Bu fonksiyon metin olarak widget'a gömülür: dışarıdaki değişkenlere erişemez, yalnızca props kullanır.
 * Dokununca başlatırken verilen bağlantı (hayya://) uygulamayı açar.
 */
export interface VakitSayaciProps {
  /** "Öğle" gibi vakit adı. */
  prayerName: string;
  /** Sayacın başladığı an (ms). */
  start: number;
  /** Vaktin çıktığı an (ms). */
  end: number;
  /** Paylaşılan klasördeki yuvarlak amblemin dosya adresi. */
  logo: string | null;
}

export const VakitSayaci = createLiveActivity<VakitSayaciProps>('VakitSayaci', (props: VakitSayaciProps, env: LiveActivityEnvironment) => {
  'widget';
  const gold = '#E7BE55';
  const range = { lower: new Date(props.start), upper: new Date(props.end) };
  const over = env.isStale === true || Date.now() >= props.end;
  const logo = props.logo ? (
    <Image uiImage={props.logo} modifiers={[frame({ width: 22, height: 22 })]} />
  ) : (
    <Image systemName="moon.stars.fill" color={gold} size={16} />
  );
  const bigLogo = props.logo ? (
    <Image uiImage={props.logo} modifiers={[frame({ width: 44, height: 44 })]} />
  ) : (
    <Image systemName="moon.stars.fill" color={gold} size={30} />
  );
  const timer = over ? (
    <Text modifiers={[font({ weight: 'bold', size: 15 }), foregroundStyle(gold)]}>çıktı</Text>
  ) : (
    <Text timerInterval={range} countsDown modifiers={[font({ weight: 'bold', size: 15 }), monospacedDigit(), foregroundStyle(gold), frame({ maxWidth: 56 })]} />
  );
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 16 })]}>
        {bigLogo}
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ weight: 'bold', size: 16 })]}>{`${props.prayerName} vakti çıkıyor`}</Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary')]}>{over ? 'Kaza olarak kılarsan serin korunur.' : 'Kıldıysan işaretle, serin büyüsün.'}</Text>
        </VStack>
        <Spacer />
        {over ? (
          <Text modifiers={[font({ weight: 'heavy', size: 22 }), foregroundStyle(gold)]}>çıktı</Text>
        ) : (
          <Text timerInterval={range} countsDown modifiers={[font({ weight: 'heavy', size: 28 }), monospacedDigit(), foregroundStyle(gold), multilineTextAlignment('trailing'), frame({ maxWidth: 96 })]} />
        )}
      </HStack>
    ),
    compactLeading: logo,
    compactTrailing: timer,
    minimal: logo,
    expandedLeading: (
      <HStack spacing={8} modifiers={[padding({ leading: 4 })]}>
        {bigLogo}
      </HStack>
    ),
    expandedCenter: <Text modifiers={[font({ weight: 'bold', size: 16 })]}>{`${props.prayerName} vakti çıkıyor`}</Text>,
    expandedTrailing: over ? (
      <Text modifiers={[font({ weight: 'heavy', size: 22 }), foregroundStyle(gold)]}>çıktı</Text>
    ) : (
      <Text timerInterval={range} countsDown modifiers={[font({ weight: 'heavy', size: 26 }), monospacedDigit(), foregroundStyle(gold), frame({ maxWidth: 90 })]} />
    ),
    expandedBottom: (
      <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary')]}>{over ? 'Kaza olarak kılarsan serin korunur.' : 'Dokun, uygulamada "Kıldım" de.'}</Text>
    ),
  };
});
