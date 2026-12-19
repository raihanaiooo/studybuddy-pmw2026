import { describe, expect, it } from 'vitest';
import { homePath } from './homePath';

describe('homePath', () => {
  it('admin ke dashboard, tutor ke halaman tutor, lainnya ditolak', () => {
    expect(homePath('admin')).toBe('/dashboard');
    expect(homePath('tutor')).toBe('/tutor');
    for (const role of ['buddy', 'customer', '']) expect(homePath(role)).toBeNull();
  });
});
