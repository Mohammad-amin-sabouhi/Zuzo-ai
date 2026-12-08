import type { Attachment } from './types';
import { estimateTokens, uid } from './utils';

const IMAGE_MAX_DIM = 1280;
const IMAGE_QUALITY = 0.82;
const MAX_TEXT_CHARS = 120_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const TEXT_EXTENSIONS = [
  'txt', 'md', 'markdown', 'json', 'jsonc', 'csv', 'tsv', 'xml', 'yml', 'yaml', 'html', 'htm',
  'css', 'scss', 'sass', 'less', 'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs',
  'java', 'kt', 'kts', 'swift', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'sh', 'bash', 'zsh', 'sql',
  'toml', 'ini', 'env', 'conf', 'log', 'svg', 'vue', 'svelte', 'dart', 'lua', 'r', 'pl', 'graphql',
];

export const CODE_EXTENSIONS = new Set([
  'js', 'jsx', 'ts', 'tsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'swift', 'c', 'h',
  'cpp', 'hpp', 'cs', 'php', 'sh', 'sql', 'html', 'htm', 'css', 'scss', 'vue', 'svelte', 'dart',
  'json', 'yml', 'yaml', 'md',
]);

function extOf(name: string): string {
  const parts = name.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export async function compressImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return await readAsDataUrl(file);
  const scale = Math.min(1, IMAGE_MAX_DIM / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close?.();
    return await readAsDataUrl(file);
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const mime = file.type === 'image/png' && file.size < 700_000 ? 'image/png' : 'image/jpeg';
  return canvas.toDataURL(mime, IMAGE_QUALITY);
}

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('خواندن فایل ناموفق بود'));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('خواندن فایل ناموفق بود'));
    reader.readAsText(file);
  });
}

/** Best-effort text extraction for PDFs using the browser's inflate support. */
export async function extractPdfText(file: File): Promise<string> {
  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    const raw = latin1(buffer);
    const chunks: string[] = [];
    const streamRe = /stream\r?\n/g;
    let match: RegExpExecArray | null;
    let guard = 0;
    while ((match = streamRe.exec(raw)) && guard < 400) {
      guard += 1;
      const start = match.index + match[0].length;
      const end = raw.indexOf('endstream', start);
      if (end < 0) break;
      let slice = buffer.subarray(start, end);
      if (slice[0] === 0x0a) slice = slice.subarray(1);
      let text = '';
      try {
        const inflated = await inflate(slice);
        text = latin1(inflated);
      } catch {
        text = latin1(slice);
      }
      const found = extractTextOperators(text);
      if (found.trim()) chunks.push(found);
      if (chunks.join('').length > MAX_TEXT_CHARS) break;
    }
    return chunks.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT_CHARS);
  } catch {
    return '';
  }
}

function latin1(bytes: Uint8Array): string {
  let out = '';
  const step = 8192;
  for (let i = 0; i < bytes.length; i += step) {
    out += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return out;
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const anyGlobal = globalThis as unknown as { DecompressionStream?: typeof DecompressionStream };
  if (!anyGlobal.DecompressionStream) throw new Error('no inflate');
  const tryFormat = async (format: 'deflate' | 'deflate-raw') => {
    const ds = new anyGlobal.DecompressionStream!(format);
    const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(ds);
    const out = await new Response(stream).arrayBuffer();
    return new Uint8Array(out);
  };
  try {
    return await tryFormat('deflate');
  } catch {
    return await tryFormat('deflate-raw');
  }
}

/** Pull readable strings out of a PDF content stream's text operators. */
function extractTextOperators(content: string): string {
  const parts: string[] = [];
  const re = /(?:\((?:\\.|[^\\()])*\)|\<[0-9A-Fa-f\s]*\>)\s*(Tj|TJ|'|")|\[((?:[^\][]|\\.)*)\]\s*TJ/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content))) {
    if (m[2] !== undefined) {
      const inner = m[2];
      const lit = /\((?:\\.|[^\\()])*\)/g;
      let l: RegExpExecArray | null;
      let line = '';
      while ((l = lit.exec(inner))) {
        line += decodePdfString(l[0].slice(1, -1));
      }
      if (line) parts.push(line);
    } else if (m[1]) {
      const literal = m[0].slice(0, m[0].indexOf(m[1])).trim();
      if (literal.startsWith('(')) parts.push(decodePdfString(literal.slice(1, -1)));
    }
  }
  return parts
    .join(' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s*\n\s*/g, '\n');
}

function decodePdfString(input: string): string {
  return input
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/\\t/g, '\t')
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/[^\x20-\x7E\u0600-\u06FF\n\t]/g, '');
}

export async function fileToAttachment(file: File): Promise<Attachment> {
  const base: Attachment = {
    id: uid('att'),
    name: file.name || 'فایل',
    mime: file.type || 'application/octet-stream',
    size: file.size,
    kind: 'other',
  };
  if (file.size > MAX_FILE_BYTES) {
    return { ...base, kind: 'other', note: 'حجم فایل بیش از ۲۵ مگابایت است' };
  }
  const ext = extOf(file.name);
  if (file.type.startsWith('image/') && ext !== 'svg') {
    try {
      const dataUrl = await compressImage(file);
      return { ...base, kind: 'image', dataUrl };
    } catch {
      return { ...base, kind: 'other', note: 'خواندن تصویر ناموفق بود' };
    }
  }
  if (file.type === 'application/pdf' || ext === 'pdf') {
    const text = await extractPdfText(file);
    if (text.trim()) {
      return { ...base, kind: 'pdf', text: text.slice(0, MAX_TEXT_CHARS) };
    }
    return {
      ...base,
      kind: 'pdf',
      note: 'متن این PDF قابل استخراج نبود (احتمالاً اسکن‌شده است)',
    };
  }
  if (TEXT_EXTENSIONS.includes(ext) || file.type.startsWith('text/')) {
    try {
      const text = await readAsText(file);
      return { ...base, kind: 'text', text: text.slice(0, MAX_TEXT_CHARS) };
    } catch {
      return { ...base, kind: 'other', note: 'خواندن فایل متنی ناموفق بود' };
    }
  }
  return { ...base, kind: 'other', note: 'این نوع فایل پشتیبانی نمی‌شود' };
}

export async function filesToAttachments(files: FileList | File[]): Promise<Attachment[]> {
  const list = Array.from(files as ArrayLike<File>);
  const out: Attachment[] = [];
  for (const file of list.slice(0, 40)) {
    try {
      out.push(await fileToAttachment(file));
    } catch {
      /* skip unreadable files */
    }
  }
  return out;
}

/** Build the text block that carries file contents into the model context. */
export function attachmentsToContext(attachments: Attachment[]): string {
  if (!attachments.length) return '';
  const blocks: string[] = [];
  for (const att of attachments) {
    if (att.kind === 'image') continue;
    if (att.text) {
      blocks.push(
        `<file name="${att.name}">\n${att.text}\n</file>`,
      );
    } else if (att.note) {
      blocks.push(`<file name="${att.name}" note="${att.note}" />`);
    }
  }
  if (!blocks.length) return '';
  return `${blocks.join('\n\n')}`;
}

export function attachmentsTokenEstimate(attachments: Attachment[]): number {
  return attachments.reduce((sum, a) => {
    if (a.text) return sum + estimateTokens(a.text);
    if (a.kind === 'image') return sum + 850;
    return sum + 20;
  }, 0);
}
