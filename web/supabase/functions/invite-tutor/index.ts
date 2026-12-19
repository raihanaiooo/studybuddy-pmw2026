// Edge Function: tautan atur password untuk tutor. Tidak mengirim email; admin meneruskannya lewat WhatsApp.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { decideInvite } from './rules.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Method tidak diizinkan' });

  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const token = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
    const { data: { user: caller } } = await db.auth.getUser(token);
    if (!caller) return json(401, { error: 'Sesi tidak valid. Login ulang.' });
    const { data: callerRow } = await db.from('users').select('role').eq('id', caller.id).single();
    if (callerRow?.role !== 'admin') return json(403, { error: 'Hanya admin yang boleh mengundang tutor.' });

    const tutorId = (await req.json().catch(() => null))?.tutor_id;
    if (typeof tutorId !== 'string') return json(400, { error: 'Tutor tidak dipilih.' });

    const { data: tutor } = await db.from('tutors').select('user_id, full_name, verification_status, account_status').eq('id', tutorId).maybeSingle();
    const { data: priv } = await db.from('tutor_private').select('email').eq('tutor_id', tutorId).maybeSingle();
    const email = priv?.email?.trim().toLowerCase() || null;

    let existing = null;
    if (tutor?.user_id || email) {
      const query = db.from('users').select('id, role');
      const { data: account, error } = await (tutor?.user_id ? query.eq('id', tutor.user_id) : query.ilike('email', email!.replace(/[\\%_]/g, '\\$&'))).limit(1).maybeSingle();
      if (error) return json(500, { error: 'Gagal memeriksa akun: ' + error.message });
      if (account) {
        const { data: linked } = await db.from('tutors').select('id').eq('user_id', account.id).limit(1).maybeSingle();
        existing = { ...account, linkedTutorId: linked?.id ?? null };
      }
    }

    const decision = decideInvite({ tutor, email, existing });
    if ('error' in decision) return json(400, { error: decision.error });

    let accountEmail = email;
    let createdId: string | null = null;
    if (decision.action === 'create') {
      const { data, error } = await db.auth.admin.createUser({
        email: email!,
        password: 'tmp-' + crypto.randomUUID() + 'Aa1',
        email_confirm: true,
        user_metadata: { full_name: tutor!.full_name, role: 'tutor' },
      });
      if (error || !data.user) return json(400, { error: 'Gagal membuat akun: ' + (error?.message ?? 'tidak diketahui') });
      createdId = data.user.id;
    } else {
      const { data } = await db.auth.admin.getUserById(decision.userId);
      accountEmail = data.user?.email ?? null;
      if (!accountEmail) return json(400, { error: 'Akun tutor ini tidak punya email.' });
    }

    const fail = async (message: string) => {
      if (createdId) {
        // akun hanya dihapus bila sudah pasti terlepas dari data tutor
        const { error: unlinkError } = await db.from('tutors').update({ user_id: null }).eq('id', tutorId).eq('user_id', createdId);
        if (!unlinkError) await db.auth.admin.deleteUser(createdId);
      }
      return json(400, { error: message });
    };

    if (createdId) {
      const { data: linked, error } = await db.from('tutors').update({ user_id: createdId }).eq('id', tutorId).is('user_id', null).select('id');
      if (error || !linked?.length) return await fail('Gagal menghubungkan akun ke tutor: ' + (error?.message ?? 'coba lagi'));
    }

    // tanda akun web harus ada sebelum tautan diberikan: akun ini hanya boleh menulis lewat RPC (migration 018)
    const userId = createdId ?? (decision as { userId: string }).userId;
    const { error: markError } = await db.from('tutor_web_accounts').upsert({ user_id: userId });
    if (markError) return await fail('Gagal menyiapkan akun. Pastikan jam-kosong-1-apply.sql sudah dijalankan: ' + markError.message);

    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'recovery', email: accountEmail! });
    if (linkError || !link.properties?.hashed_token) return await fail('Gagal membuat tautan: ' + (linkError?.message ?? 'tidak diketahui'));

    return json(200, { token_hash: link.properties.hashed_token });
  } catch (e) {
    return json(500, { error: e instanceof Error ? e.message : 'Kesalahan server' });
  }
});
