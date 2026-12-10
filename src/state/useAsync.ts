import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Ekran her odaklandığında veya key değiştiğinde veriyi yeniden yükler. */
export function useFocusData<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [n, setN] = useState(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const key = JSON.stringify(deps);
  const cb = useCallback(() => {
    let alive = true;
    loadRef.current().then((d) => alive && setData(d)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [key, n]); // eslint-disable-line react-hooks/exhaustive-deps -- key, deps'in serileştirilmiş hali
  useFocusEffect(cb);
  return { data, reload: () => setN((x) => x + 1) };
}

/** Render sırasında Date.now() çağırmamak için: uygulama saatini ya da ilk render anını verir. */
export function useMountTime(): number {
  const [t] = useState(() => Date.now());
  return t;
}
