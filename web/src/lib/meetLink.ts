import { normalizeWhatsapp } from './tutorApplication';

export interface BuddyRef {
  order_id: string;
  buddy_name: string;
  whatsapp: string | null;
}

export interface LinkedSession extends BuddyRef {
  meet_link: string;
  created_at: string;
}

const name = (b: BuddyRef) => b.buddy_name.trim().toLowerCase();
const phone = (b: BuddyRef) => normalizeWhatsapp(b.whatsapp ?? '');

/** Nama harus sama; nomor WA ikut dibandingkan hanya bila keduanya terisi. */
function sameBuddy(a: BuddyRef, b: BuddyRef): boolean {
  return name(a) === name(b) && (!phone(a) || !phone(b) || phone(a) === phone(b));
}

/** Link GMeet ikut buddy: link terbaru dari order yang sama, bila belum ada dari order lain milik buddy itu. */
export function suggestMeetLink(rows: ReadonlyArray<LinkedSession>, buddy: BuddyRef): string {
  const newest = (list: LinkedSession[]) => [...list].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.meet_link;
  return newest(rows.filter((r) => r.order_id === buddy.order_id)) ?? newest(rows.filter((r) => sameBuddy(r, buddy))) ?? '';
}
