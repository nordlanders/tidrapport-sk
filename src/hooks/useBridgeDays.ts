import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface BridgeDay {
  id: string;
  day_date: string; // yyyy-MM-dd
  name: string;
}

function fmt(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Loads bridge days ("klämdagar") from the database and exposes helpers
 * to check whether a given date is a bridge day.
 */
export function useBridgeDays() {
  const [bridgeDays, setBridgeDays] = useState<BridgeDay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('bridge_days')
        .select('id, day_date, name')
        .order('day_date', { ascending: true });
      if (!cancelled) {
        setBridgeDays((data ?? []) as BridgeDay[]);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const map = new Map(bridgeDays.map(b => [b.day_date, b.name]));

  function getBridgeDayName(date: Date): string | null {
    return map.get(fmt(date)) ?? null;
  }

  function isBridgeDay(date: Date): boolean {
    return map.has(fmt(date));
  }

  return { bridgeDays, loading, getBridgeDayName, isBridgeDay };
}
