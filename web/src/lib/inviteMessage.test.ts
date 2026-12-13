import { describe, expect, it } from 'vitest';
import { inviteLink, inviteMessage } from './inviteMessage';

describe('inviteMessage', () => {
  it('memuat nama dan tautan dengan token yang di-encode', () => {
    expect(inviteLink('https://studybuddy.id', 'ab+c=')).toBe('https://studybuddy.id/tutor/buat-password?token_hash=ab%2Bc%3D');
    const text = inviteMessage('Rina', 'https://studybuddy.id', 'ab+c=');
    expect(text).toContain('Rina');
    expect(text).toContain('https://studybuddy.id/tutor/buat-password?token_hash=ab%2Bc%3D');
  });
});
