import ExcelJS from 'exceljs';
import { stringify } from 'csv-stringify/sync';

export interface Column {
  key: string;
  header: string;
  width?: number;
  /** Excel number format, e.g. '#,##0.00' or '0.0"%"'. */
  numFmt?: string;
}

export type Row = Record<string, string | number | boolean | Date | null | undefined>;

/** Cells starting with = + - @ are prefixed so spreadsheet apps never run them as formulas (CSV injection). */
const safe = (v: Row[string]) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) return `'${v}`;
  return v;
};

export function toCsv(columns: Column[], rows: Row[]) {
  return Buffer.from(
    '﻿' + stringify(rows.map((r) => columns.map((c) => safe(r[c.key]))), { header: true, columns: columns.map((c) => c.header) }),
    'utf8',
  );
}

export async function toXlsx(sheets: { name: string; columns: Column[]; rows: Row[] }[], title = 'Price Monitor') {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Price Monitor';
  wb.title = title;
  wb.created = new Date();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    ws.columns = s.columns.map((c) => ({ header: c.header, key: c.key, width: c.width ?? Math.max(12, c.header.length + 2), style: c.numFmt ? { numFmt: c.numFmt } : {} }));
    ws.addRows(s.rows.map((r) => Object.fromEntries(s.columns.map((c) => [c.key, typeof r[c.key] === 'string' ? safe(r[c.key]) : r[c.key] ?? null]))));
    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: s.columns.length } };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
