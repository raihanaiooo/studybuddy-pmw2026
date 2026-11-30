import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('memisahkan kolom dengan titik koma dan baris dengan CRLF', () => {
    expect(toCsv(['A', 'B'], [['x', 'y']])).toBe('A;B\r\nx;y');
  });
  it('mengapit isi yang memuat titik koma, kutip, atau baris baru', () => {
    expect(toCsv(['A'], [['a;b'], ['kata "x"'], ['dua\nbaris']])).toBe('A\r\n"a;b"\r\n"kata ""x"""\r\n"dua\nbaris"');
  });
  it('angka memakai koma desimal, kosong menjadi teks kosong', () => {
    expect(toCsv(['A', 'B', 'C'], [[23833.33, -5000, null]])).toBe('A;B;C\r\n23833,33;-5000;');
    expect(toCsv(['A', 'B'], [[undefined, 0]])).toBe('A;B\r\n;0');
  });
  it('teks yang bisa dibaca sebagai rumus diberi tanda kutip di depan', () => {
    expect(toCsv(['A'], [['=1+1'], ['+62'], ['-x'], ['@a'], ['\tz']])).toBe("A\r\n'=1+1\r\n'+62\r\n'-x\r\n'@a\r\n'\tz");
  });
});
