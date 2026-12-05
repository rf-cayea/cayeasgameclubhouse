import { useCallback, useEffect, useRef, useState } from 'react';
import { loadEconomyCatalog } from './store';
import type { EconomyCatalogItem } from './economy-protocol';

// Share simultaneous reads, not stale quotes across visits.
let inFlight: Promise<EconomyCatalogItem[]> | undefined;
function readCatalog() {
  if (!inFlight) inFlight = loadEconomyCatalog().finally(() => { inFlight = undefined; });
  return inFlight;
}
export function useStoreCatalog() {
  const [items, setItems] = useState<EconomyCatalogItem[] | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    setItems(null); setError('');
    try {
      const catalog = await readCatalog();
      if (version === generation.current) setItems(catalog);
    } catch {
      if (version === generation.current) setError('Store prices are temporarily unavailable. You can still preview items.');
    }
  }, []);
  useEffect(() => { void refresh(); return () => { ++generation.current; }; }, [refresh]);
  return { items, error, refresh };
}
