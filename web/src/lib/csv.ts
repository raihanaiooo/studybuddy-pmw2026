/** CSV untuk Excel berbahasa Indonesia: pemisah titik koma, koma desimal. */
export type CsvCell = string | number | null | undefined;

// awalan yang dibaca spreadsheet sebagai rumus; isian dari form publik tidak boleh dijalankan
const FORMULA = /^[=+\-@\t\r]/;

function cell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value).replace('.', ',');
  const text = FORMULA.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  return [headers, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
