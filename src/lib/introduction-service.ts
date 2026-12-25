import { supabase } from '@/integrations/supabase/client';

/** Missing completion means a new account; existing accounts were exempted at launch. */
export async function fetchIntroductionPending(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('user_introductions')
    .select('user_id').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Introduktionen kunde inte hämtas. Försök igen.');
  return data === null;
}

export async function completeIntroduction(userId: string): Promise<void> {
  const { error } = await supabase.from('user_introductions')
    .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw new Error('Det gick inte att spara introduktionen. Försök igen.');
}