# Akun Tutor dan Jam Kosong (Tahap 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tutor bisa login di web dan mengisi mapel serta jam kosongnya; admin mengundang tutor lewat WA dan melihat hasil isiannya.

**Architecture:** Admin membuat tautan atur password lewat edge function `invite-tutor` (tanpa email). Tutor hanya membaca jam kosongnya sendiri; semua penulisan lewat satu RPC yang memeriksa identitasnya. Halaman tutor terpisah dari layout admin.

**Tech Stack:** React 19, react-router 7, Tailwind 4, Supabase (Postgres RLS, Edge Function Deno), Vitest, psql untuk uji SQL.

**Spec:** https://claude.ai/artifact/WdtsLZ6Y4niUPDqJ3PDpuL (disetujui management 2026-12-13)

## Global Constraints

- Teks layar berbahasa Indonesia, sederhana.
- Peran ditentukan di server, bukan dari data yang dikirim browser.
- Tutor hanya mengubah jam kosong dan mapelnya sendiri; kontak buddy tidak pernah tampil ke tutor.
- Zona waktu: `WIB`, `WITA`, `WIT`. Pola yang tidak dikonfirmasi **14 hari** dianggap basi.
- Pola jam: mingguan ditambah pengecualian per tanggal.
- Tidak mengubah tabel `tutors` (trigger `guard_tutors` tetap).
- Commit per tugas hanya setelah Rifky mengizinkan; jangan merge atau push.
- SQL produksi dijalankan Rifky sendiri dari `D:\StudyBuddy\supabase-apply`.
- Cabang `feat/akun-tutor`, dibuat setelah pekerjaan `feat/logo-info-log` di-commit.
- Jalankan perintah `npm`/`npx` dari folder `web`.

## Review Focus

1. Email undangan milik akun admin atau buddy: harus ditolak, tidak boleh menghasilkan tautan atur password (Task 3).
2. Akun bermodal daftar sendiri (peran `tutor`, tanpa baris tutor terverifikasi): tidak bisa menyimpan apa pun (Task 1).
3. Dua rentang jam bertumpuk di hari yang sama, atau jam selesai sebelum jam mulai: ditolak dengan pesan jelas (Task 1, 2).
4. Tautan undangan kedaluwarsa atau sudah dipakai: halaman menjelaskan dan menyuruh minta tautan baru (Task 3).
5. Tutor belum pernah mengisi sama sekali: admin melihat "Belum diisi", bukan "Basi" atau layar kosong (Task 2, 5).

---

### Task 1: Database jam kosong

**Files:**
- Create: `supabase/migration/018_jam_kosong.sql`
- Test: `supabase/tests/jam_kosong.test.sql`
- Create: `D:\StudyBuddy\supabase-apply\jam-kosong-1-apply.sql`, `-2-verify.sql`, `-3-rollback.sql`

**Interfaces:**
- Produces:
  - `tutor_availability(tutor_id uuid pk → tutors on delete cascade, tz text, confirmed_at timestamptz)`
  - `tutor_weekly_slots(id, tutor_id, weekday int 1..7 /* 1=Senin */, start_time time, end_time time)`
  - `tutor_date_slots(id, tutor_id, slot_date date, kind text 'libur'|'tambah', start_time time null, end_time time null)`; `libur` tanpa jam, `tambah` wajib jam
  - `current_tutor_id() returns uuid`: tutor milik `auth.uid()` yang `verification_status='verified'` dan `account_status='active'`, selain itu null
  - `save_my_availability(p jsonb) returns timestamptz`, `p = {tz, subjects: string[], weekly: [{weekday,start,end}], dates: [{date,kind,start?,end?}]}`; mengganti semua baris, memperbarui `tutors.subjects`, mengisi `confirmed_at = now()`
  - Kode galat: `bukan_tutor`, `zona_tidak_valid`, `jam_tidak_valid`, `jam_bertumpuk`, `tanggal_tidak_valid`, `mapel_kosong`

Ketiga tabel: RLS aktif; `authenticated` hanya `select` (baris sendiri atau admin); tanpa hak apa pun untuk `anon`; `save_my_availability` `security definer`, hanya `authenticated`.

- [ ] **Step 1: Tulis uji yang gagal** dengan pola `tests/tambah_tutor.test.sql` (`\i order_stubs.sql`, `009`, `010`, `018` dua kali, `th.as_user`). Kasus yang wajib ada:
  - `[bukan tutor]` buddy, dan user peran `tutor` tanpa baris tutor → `bukan_tutor`
  - `[belum diverifikasi]` dan `[nonaktif]` → `bukan_tutor`
  - `[anon]` tidak punya hak execute
  - `[simpan]` 2 pola + 1 `libur` + 1 `tambah` tersimpan; `subjects` berubah; `confirmed_at` terisi
  - `[ganti]` simpan kedua kali menggantikan, bukan menambah
  - `[jam]` end ≤ start → `jam_tidak_valid`; weekday 0 atau 8 → `jam_tidak_valid`
  - `[tumpuk]` Senin 09:00-11:00 dan 10:00-12:00 → `jam_bertumpuk`; 09:00-11:00 dan 11:00-12:00 diterima
  - `[tanggal]` tanggal kemarin atau lebih dari 90 hari ke depan → `tanggal_tidak_valid`
  - `[zona]` `'GMT'` → `zona_tidak_valid`; `[mapel]` `[]` → `mapel_kosong`
  - `[atomik]` galat meninggalkan isian lama utuh
  - `[baca]` tutor A tidak melihat baris tutor B; tutor tidak bisa `insert`/`delete` langsung; admin melihat semua
- [ ] **Step 2:** Jalankan `PGHOST=localhost PGPORT=54329 PGUSER=postgres bash supabase/tests/run.sh --no-migration jam_kosong.test.sql` (server sementara: `initdb` lalu `pg_ctl -o "-p 54329"` di folder sementara). Harapan: gagal, berkas migration belum ada.
- [ ] **Step 3:** Tulis `018_jam_kosong.sql`, aman dijalankan ulang.
- [ ] **Step 4:** Jalankan lagi. Harapan: keluar 0.
- [ ] **Step 5:** Tulis tiga berkas apply (pola `info-bisnis-*`); uji apply → verify → rollback → apply di database sementara.
- [ ] **Step 6: Commit** `feat(db): jam kosong tutor (migration 018)`

### Task 2: Aturan jam kosong di web

**Files:**
- Create: `web/src/lib/availability.ts`, `web/src/lib/api/availability.ts`
- Test: `web/src/lib/availability.test.ts`

**Interfaces:**
- Consumes: tabel dan RPC Task 1.
- Produces:
```ts
type Tz = 'WIB' | 'WITA' | 'WIT';
interface WeeklySlot { weekday: number; start: string; end: string }   // 'HH:MM'
interface DateSlot { date: string; kind: 'libur' | 'tambah'; start?: string; end?: string }
interface Availability { tz: Tz; subjects: string[]; weekly: WeeklySlot[]; dates: DateSlot[] }
validateAvailability(a: Availability, today: string): string | null   // pesan galat pertama
availabilityState(confirmedAt: string | null, now: Date): 'kosong' | 'aktif' | 'basi'
availabilityErrorMessage(raw: string): string
// api/availability.ts
fetchAvailability(tutorId: string): Promise<{ availability: Availability; confirmedAt: string | null }>  // baris tanggal lampau dibuang
saveAvailability(a: Availability): Promise<string>   // confirmed_at
fetchMyTutor(): Promise<{ id: string; full_name: string; subjects: string[] } | null>  // lewat rpc current_tutor_id
```

- [ ] **Step 1: Uji gagal:**
```ts
expect(availabilityState(null, now)).toBe('kosong');
expect(availabilityState(daysAgo(14), now)).toBe('aktif');
expect(availabilityState(daysAgo(15), now)).toBe('basi');
expect(validateAvailability(tumpuk, '2026-12-14')).toMatch(/bertumpuk/);
expect(validateAvailability(sambung /* 09-11, 11-12 */, '2026-12-14')).toBeNull();
expect(validateAvailability(selesaiSebelumMulai, '2026-12-14')).toMatch(/Jam selesai/);
expect(validateAvailability(tanpaMapel, '2026-12-14')).toMatch(/mapel/i);
expect(validateAvailability(tanggalLampau, '2026-12-14')).toMatch(/Tanggal/);
expect(availabilityErrorMessage('jam_bertumpuk')).toMatch(/bertumpuk/);
```
- [ ] **Step 2:** `npx vitest run src/lib/availability.test.ts` → gagal.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** Uji yang sama → lulus.
- [ ] **Step 5: Commit** `feat: aturan jam kosong tutor`

### Task 3: Undangan tutor dan atur password

**Files:**
- Create: `web/supabase/functions/invite-tutor/index.ts`, `web/supabase/functions/invite-tutor/rules.ts`
- Test: `web/supabase/functions/invite-tutor/rules.test.ts`
- Create: `web/src/pages/tutor-portal/SetPasswordPage.tsx`
- Modify: `web/src/App.tsx` (rute publik `/tutor/buat-password`)

**Interfaces:**
- Produces:
```ts
type InviteDecision = { action: 'create' } | { action: 'link'; userId: string } | { action: 'reset'; userId: string } | { error: string };
decideInvite(input: {
  tutor: { user_id: string | null; verification_status: string; account_status: string } | null;
  email: string | null;
  existing: { id: string; role: string; linkedTutorId: string | null } | null;  // akun ber-email sama, atau akun tutor.user_id
}): InviteDecision
```
- Edge function `invite-tutor`: body `{ tutor_id, site_url }` → `{ token_hash }`; hanya pemanggil admin (pola `create-tutor/index.ts`). Akun baru: `auth.admin.createUser` dengan `user_metadata.role='tutor'` dan password acak, lalu isi `tutors.user_id`. Tautan: `auth.admin.generateLink({ type: 'recovery', email })`, kembalikan `properties.hashed_token`. Gagal setelah akun dibuat → hapus akunnya.
- Halaman `/tutor/buat-password?token_hash=…`: tombol **Lanjutkan** baru memanggil `supabase.auth.verifyOtp({ token_hash, type: 'recovery' })` (pratinjau tautan di WA tidak menghanguskan token), lalu form password (minimal 8 huruf) `supabase.auth.updateUser`, lalu ke `/tutor`. `verifyOtp` dipakai karena klien memakai `flowType: 'pkce'`.

- [ ] **Step 1: Uji gagal** untuk `decideInvite`: tanpa tutor → error; tutor belum `verified` atau nonaktif → error; tanpa email → error `Isi email tutor dulu`; akun lain berperan `admin` → error; `buddy` → error; `tutor` sudah tertaut tutor lain → error; `tutor` belum tertaut → `link`; tidak ada akun → `create`; `tutor.user_id` terisi dan perannya `tutor` → `reset`; `tutor.user_id` terisi dan perannya `admin` → error.
- [ ] **Step 2:** `npx vitest run supabase/functions/invite-tutor/rules.test.ts` → gagal.
- [ ] **Step 3:** Tulis `rules.ts`, `index.ts`, `SetPasswordPage.tsx`, rute. Tanpa `token_hash` atau `verifyOtp` gagal: "Tautan sudah tidak berlaku. Minta tautan baru ke admin."
- [ ] **Step 4:** Uji lulus; `npx tsc -b --noEmit` keluar 0.
- [ ] **Step 5: Commit** `feat: undangan akun tutor lewat tautan`

### Task 4: Halaman tutor

**Files:**
- Create: `web/src/pages/tutor-portal/TutorHomePage.tsx`, `web/src/components/TutorRoute.tsx`, `web/src/components/tutor-portal/WeeklySlotsEditor.tsx`, `DateSlotsEditor.tsx`
- Create: `web/src/lib/homePath.ts`; Test: `web/src/lib/homePath.test.ts`
- Modify: `web/src/pages/LoginPage.tsx`, `web/src/App.tsx`

**Interfaces:**
- Consumes: Task 2; `SUBJECT_OPTIONS` dari `lib/tutorApplication`, `Chips` dari `components/tutor/formParts`, `Logo`.
- Produces: `homePath(role: string): '/dashboard' | '/tutor' | null`; rute `/tutor`.

Halaman (lebar HP 360px dulu): nama tutor dan tombol keluar; status ("Belum diisi" / "Perlu dikonfirmasi ulang" / "Terakhir dikonfirmasi <tanggal>"); mapel; pilihan zona; jam per hari Senin–Minggu (tambah/hapus rentang); pengecualian tanggal; satu tombol **Simpan dan konfirmasi**. Menyimpan tanpa perubahan tetap memperbarui konfirmasi. Akun tanpa tutor terhubung: pesan "Akun ini belum terhubung ke data tutor. Hubungi admin."

- [ ] **Step 1: Uji gagal:** `homePath('admin')` → `/dashboard`; `homePath('tutor')` → `/tutor`; `homePath('buddy')` → null.
- [ ] **Step 2:** `npx vitest run src/lib/homePath.test.ts` → gagal.
- [ ] **Step 3:** Implementasi. `LoginPage`: peran null tetap keluar dengan pesan "Akun ini tidak punya akses web."; teks "akun Admin" menjadi netral.
- [ ] **Step 4:** `npx vitest run`, `npm run build` → lulus.
- [ ] **Step 5: Commit** `feat: halaman jam kosong tutor`

### Task 5: Sisi admin dan serah terima

**Files:**
- Create: `web/src/components/tutor/TutorAccountCard.tsx`, `web/src/lib/inviteMessage.ts`; Test: `web/src/lib/inviteMessage.test.ts`
- Modify: `web/src/pages/tutor/TutorDetailPage.tsx` (kartu di bawah "Kontak & Rekening")

**Interfaces:**
- Consumes: `fetchAvailability`, `availabilityState` (Task 2); `invite-tutor` (Task 3); `waLink` dari `lib/waTemplates`.
- Produces: `inviteMessage(name: string, siteUrl: string, tokenHash: string): string`

Kartu: **Undang ke web** (atau **Kirim ulang tautan** bila `user_id` terisi) → membuka WA dengan pesan siap kirim, dan tombol **Salin tautan**; tanpa nomor WA hanya salin. Di bawahnya status jam kosong dan ringkasan per hari beserta zona dan mapel.

- [ ] **Step 1: Uji gagal:** pesan memuat nama dan `${siteUrl}/tutor/buat-password?token_hash=${encodeURIComponent(tokenHash)}`.
- [ ] **Step 2:** `npx vitest run src/lib/inviteMessage.test.ts` → gagal.
- [ ] **Step 3:** Implementasi; galat fungsi ditampilkan apa adanya di kartu.
- [ ] **Step 4:** `npx vitest run`, `npm run build` → lulus. Cek `/tutor/buat-password` tanpa token di browser lebar 360px.
- [ ] **Step 5:** Berikan Rifky daftar langkah: jalankan `jam-kosong-1` lalu `-2`; `npx supabase functions deploy invite-tutor` dari folder `web`; di Supabase Auth naikkan masa berlaku OTP email ke 86400 detik; deploy web; uji dengan satu tutor sungguhan (undang → buat password → isi jam → lihat di detail tutor).
- [ ] **Step 6: Commit** `feat: undang tutor dan lihat jam kosong di admin`
