import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

/** Testimoni terbit untuk landing. Isi terlalu pendek dianggap placeholder dan dibuang. */
export function useTestimonials() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from('testimonials')
      .select('*')
      .eq('is_published', true)
      .limit(3)
      .then(({ data }) => {
        if (active && data) setItems(data.filter(t => typeof t.content === 'string' && t.content.trim().length >= 25));
      });
    return () => { active = false; };
  }, []);

  return items;
}
