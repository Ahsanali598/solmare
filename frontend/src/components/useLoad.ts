import { useCallback, useEffect, useRef, useState } from 'react';

/** Loads data for a page. Pass a loader wrapped in useCallback, so it runs again only when its inputs change. */
export function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(() => {
    const turn = ++latest.current;
    setFailed(false);
    // A slow answer to an old search must not replace the answer to a newer one.
    loader().then(
      (result) => { if (turn === latest.current) setData(result); },
      () => { if (turn === latest.current) setFailed(true); },
    );
  }, [loader]);

  useEffect(() => {
    const turns = latest;
    reload();
    // Leaving the page makes any answer still on its way out of date.
    return () => { turns.current++; };
  }, [reload]);

  return { data, failed, reload, setData };
}
