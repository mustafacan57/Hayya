import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Ekran her odaklandığında veya key değiştiğinde veriyi yeniden yükler. */
export function useFocusData<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; error: string | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const key = JSON.stringify(deps);
  const cb = useCallback(() => {
    let alive = true;
    // Hata yutulmaz: ekran sonsuza dek "yükleniyor"da kalmasın, hata durumu ve "Tekrar dene" gösterebilsin
    loadRef.current()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, [key, n]); // eslint-disable-line react-hooks/exhaustive-deps -- key, deps'in serileştirilmiş hali
  useFocusEffect(cb);
  return { data, error, reload: () => setN((x) => x + 1) };
}

/** Render sırasında Date.now() çağırmamak için: uygulama saatini ya da ilk render anını verir. */
export function useMountTime(): number {
  const [t] = useState(() => Date.now());
  return t;
}
