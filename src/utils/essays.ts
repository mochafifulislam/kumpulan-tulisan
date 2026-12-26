import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

export interface Essay {
  slug: string;
  judul: string;
  tanggal: string;
  bab: string;
  bookSlug: string;
  body: string;
  html: string;
  excerpt: string;
  readTime: string;
}

export interface Book {
  title: string;
  slug: string;
  vol: number;
  essays: Essay[];
}

export function slugify(str: string): string {
  return (str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function roman(n: number): string {
  const map: [number, string][] = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let res = '';
  for (const [val, sym] of map) {
    while (n >= val) { res += sym; n -= val; }
  }
  return res || String(n);
}

export function fmtDate(dStr: string): string {
  const d = new Date(dStr + 'T00:00:00');
  return isNaN(d.getTime())
    ? dStr
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function stripMD(md: string): string {
  return md.replace(/^#+\s+/gm, '').replace(/[*_>`~-]/g, '').replace(/\s+/g, ' ').trim();
}

function parseMD(raw: string, slug: string): Essay {
  const cleanTitle = slug.replace(/^\d+[-_\s]*/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  let judul = cleanTitle;
  let tanggal = new Date().toISOString().slice(0, 10);
  let bab = 'Refleksi Sosial';
  let body = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();

  const fmMatch = body.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (fmMatch) {
    fmMatch[1].split('\n').forEach(line => {
      const idx = line.indexOf(':');
      if (idx === -1) return;
      const k = line.slice(0, idx).trim().toLowerCase();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (k === 'judul' || k === 'title') judul = v;
      if (k === 'tanggal' || k === 'date') tanggal = v;
      if (['bab', 'kategori', 'chapter', 'buku'].includes(k)) bab = v;
    });
    body = fmMatch[2].trim();
  }

  if (!bab || bab.toLowerCase() === 'esai') bab = 'Refleksi Sosial';
  const plain = stripMD(body);
  const excerpt = plain.length > 165 ? plain.slice(0, 165).trim() + '…' : plain;
  const words = plain.split(/\s+/).filter(Boolean).length;
  const readTime = Math.max(1, Math.ceil(words / 200)) + ' mnt baca';

  return {
    slug,
    judul,
    tanggal,
    bab,
    bookSlug: slugify(bab),
    body,
    html: marked.parse(body) as string,
    excerpt,
    readTime,
  };
}

export function getAllEssays(): Essay[] {
  const dir = path.resolve(process.cwd(), 'tulisan');
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.md'));
  const essays = files.map(f => {
    const raw = fs.readFileSync(path.join(dir, f), 'utf-8');
    return parseMD(raw, f.replace(/\.md$/i, ''));
  });
  return essays.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}

export function getAllBooks(): Book[] {
  const essays = getAllEssays();
  const titles = [...new Set(essays.map(e => e.bab))];
  return titles.map((title, i) => ({
    title,
    slug: slugify(title),
    vol: i + 1,
    essays: essays.filter(e => e.bab === title),
  }));
}
