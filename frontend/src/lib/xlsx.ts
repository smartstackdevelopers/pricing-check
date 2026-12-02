/**
 * Minimal .xlsx reader: returns the first worksheet as rows of strings.
 * No dependency — an .xlsx file is a zip of XML files, unzipped with the browser's DecompressionStream.
 * Handles shared strings, inline strings, numbers and booleans. Dates come back as Excel serial numbers.
 */

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: ArrayBuffer): Promise<Map<string, () => Promise<string>>> {
  const v = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a valid .xlsx file');
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = new Map<string, () => Promise<string>>();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Corrupt .xlsx file');
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name, async () => {
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const raw = bytes.subarray(start, start + size);
      if (method === 0) return dec.decode(raw);
      if (method === 8) return dec.decode(await inflateRaw(raw));
      throw new Error('Unsupported compression in .xlsx file');
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const tags = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS('*', name));
const text = (el: Element) => tags(el, 't').map((t) => t.textContent ?? '').join('');

function colIndex(ref: string) {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export async function readXlsx(file: File): Promise<string[][]> {
  const files = await unzip(await file.arrayBuffer());
  const read = async (path: string) => (files.has(path) ? xml(await files.get(path)!()) : null);

  // First sheet in workbook order (falls back to sheet1.xml).
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await read('xl/workbook.xml');
  const rels = await read('xl/_rels/workbook.xml.rels');
  const first = wb && tags(wb, 'sheet')[0];
  const rid = first?.getAttribute('r:id') ?? first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const target = rid && rels ? tags(rels, 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target') : null;
  if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;

  const sheet = await read(sheetPath);
  if (!sheet) throw new Error('The workbook has no worksheet');
  const sst = await read('xl/sharedStrings.xml');
  const shared = sst ? tags(sst, 'si').map(text) : [];

  const rows: string[][] = [];
  for (const row of tags(sheet, 'row')) {
    const out: string[] = [];
    tags(row, 'c').forEach((c, i) => {
      const ref = c.getAttribute('r');
      const idx = ref ? colIndex(ref) : i;
      const type = c.getAttribute('t');
      const val = tags(c, 'v')[0]?.textContent ?? '';
      let s = val;
      if (type === 's') s = shared[Number(val)] ?? '';
      else if (type === 'inlineStr') s = text(c);
      else if (type === 'b') s = val === '1' ? 'TRUE' : 'FALSE';
      while (out.length < idx) out.push('');
      out[idx] = s;
    });
    rows.push(out);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}
