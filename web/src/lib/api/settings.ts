import { supabase } from '../supabase';
import { DEFAULT_TEMPLATES, mergeTemplates, type WaTemplates } from '../waTemplates';

async function readSetting(key: string): Promise<unknown> {
  const { data, error } = await supabase.from('app_settings').select('value').eq('key', key).maybeSingle();
  if (error) throw error;
  return data?.value ?? null;
}

async function writeSetting(key: string, value: unknown): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}

export async function fetchTutorPct(): Promise<number> {
  const value = await readSetting('tutor_pct');
  return typeof value === 'number' ? value : 70;
}

export const saveTutorPct = (value: number) => writeSetting('tutor_pct', value);

export async function fetchTemplates(): Promise<WaTemplates> {
  return mergeTemplates(await readSetting('wa_templates'));
}

/** Untuk tombol kirim WA: bila pengaturan tidak terbaca, pakai teks bawaan. */
export const fetchTemplatesOrDefault = () => fetchTemplates().catch(() => DEFAULT_TEMPLATES);

export const saveTemplates = (templates: WaTemplates) => writeSetting('wa_templates', templates);
