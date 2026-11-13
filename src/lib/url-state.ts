import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

type ParamValue = string | number | boolean | null | undefined;

/**
 * List-screen state (page, sort, q, filters) kept in the URL so it survives refresh and is
 * shareable. Changing anything other than `page` resets to page 1.
 */
export function useListParams<K extends string>(keys: readonly K[]) {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo(() => {
    const out = {} as Record<K | 'page' | 'sort' | 'q', string | undefined>;
    for (const k of [...keys, 'page', 'sort', 'q'] as const)
      out[k] = searchParams.get(k) ?? undefined;
    return out;
  }, [keys, searchParams]);

  const page = Math.max(1, Number(params.page) || 1);

  const set = useCallback(
    (patch: Partial<Record<K | 'page' | 'sort' | 'q', ParamValue>>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch) as [string, ParamValue][]) {
            if (v === undefined || v === null || v === '' || v === false) next.delete(k);
            else next.set(k, String(v));
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  return { params, page, set };
}
