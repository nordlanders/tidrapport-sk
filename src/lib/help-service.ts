import { supabase } from '@/integrations/supabase/client';
import type { ManualKind } from './manual-access';

export interface ManualBlock {
  type: 'p' | 'ol' | 'ul';
  text?: string;
  icon?: string;
  items?: string[];
}

export interface ManualItem {
  id: string;
  title: string;
  icon?: string;
  blocks: ManualBlock[];
}

export interface ManualCard {
  title: string;
  icon?: string;
  description?: string;
  items?: ManualItem[];
  blocks?: ManualBlock[];
}

interface ManualResponse {
  cards?: ManualCard[];
  error?: string;
}

/** The manual texts live on the server; it refuses callers who are not signed in or lack the role a manual is written for. */
export async function fetchManual(manual: ManualKind): Promise<ManualCard[]> {
  const { data, error } = await supabase.functions.invoke<ManualResponse>('help-content', { body: { manual } });
  if (error || !data?.cards) throw new Error('Manualen kunde inte hämtas');
  return data.cards;
}
